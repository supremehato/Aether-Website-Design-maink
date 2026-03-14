import express from 'express';
import { prepare } from '../db-helpers.js';
import { v4 as uuidv4 } from 'uuid';
import { getLuarmorUserByDiscordId, createLuarmorKey, extendLuarmorKey } from '../luarmor.js';
import { logSlotPurchase } from '../discord-logger.js';

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

router.get('/', requireAuth, async (req, res) => {
  const bookings = await prepare(`
    SELECT b.*, s.id as slot_number
    FROM bookings b
    LEFT JOIN slots s ON b.slot_id = s.id
    WHERE b.user_id = ?
    ORDER BY b.created_at DESC
  `).all([req.session.userId]);

  res.json(bookings.map(b => ({
    id: b.id,
    hours: parseFloat(b.hours),
    cost: parseFloat(b.cost),
    slotId: b.slot_number || b.slot_id,
    date: new Date(b.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    status: b.status,
    timeRemaining: b.time_remaining,
    start_time: b.start_time,
    end_time: b.end_time,
  })));
});

router.post('/create', requireAuth, async (req, res) => {
  const { hours, slotId } = req.body;

  if (!hours || hours < 1) {
    return res.status(400).json({ error: 'Minimum 1 hour required' });
  }

  const user = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);
  const cost = hours * 3.5;

  if (user.balance < cost) {
    return res.status(400).json({ error: 'Insufficient balance' });
  }

  // Check if user already has an active booking
  const activeBooking = await prepare(`
    SELECT * FROM bookings WHERE user_id = ? AND status = 'active'
  `).get([req.session.userId]);

  if (activeBooking) {
    // ============ EXTEND EXISTING BOOKING ============

    // Verify this user actually owns the slot their booking claims
    const ownedSlot = await prepare(
      'SELECT * FROM slots WHERE id = ? AND current_user_id = ? AND current_booking_id = ?'
    ).get([activeBooking.slot_id, req.session.userId, activeBooking.id]);

    if (!ownedSlot) {
      // The slot doesn't belong to this user — their booking is orphaned.
      // Mark it as completed and tell them to purchase fresh.
      await prepare(`UPDATE bookings SET status = 'completed' WHERE id = ?`).run([activeBooking.id]);
      return res.status(400).json({
        error: 'Your previous session was invalid (slot conflict). It has been cleared. Please purchase a new slot.'
      });
    }

    // Add hours to the current booking's end_time
    const newEndTime = new Date(new Date(activeBooking.end_time).getTime() + hours * 60 * 60 * 1000).toISOString();
    const newTotalHours = parseFloat(activeBooking.hours) + hours;
    const newTotalCost = parseFloat(activeBooking.cost) + cost;

    // Update booking with extended time
    await prepare(`
      UPDATE bookings 
      SET end_time = ?, hours = ?, cost = ?
      WHERE id = ?
    `).run([newEndTime, newTotalHours, newTotalCost, activeBooking.id]);

    // Deduct balance
    await prepare(`
      UPDATE users SET balance = balance - ? WHERE id = ?
    `).run([cost, req.session.userId]);

    // Update slot time_remaining display AND ensure current_user_id is correct
    const msLeft = new Date(newEndTime).getTime() - Date.now();
    const totalMinutes = Math.floor(msLeft / 60000);
    const displayHours = Math.floor(totalMinutes / 60);
    const displayMinutes = totalMinutes % 60;
    await prepare(`
      UPDATE slots SET time_remaining = ?, current_user_id = ?, updated_at = NOW()
      WHERE current_booking_id = ?
    `).run([`${displayHours}h ${displayMinutes}m`, req.session.userId, activeBooking.id]);

    // Record transaction
    const transactionId = uuidv4();
    await prepare(`
      INSERT INTO transactions (id, user_id, amount, type, description)
      VALUES (?, ?, ?, 'purchase', ?)
    `).run([transactionId, req.session.userId, -cost, `Extended booking +${hours}h on Slot #${activeBooking.slot_id}`]);

    // Extend Luarmor key
    let scriptKey = user.luarmor_user_key || null;
    try {
      const discordId = user.discord_id;
      const existing = await getLuarmorUserByDiscordId(discordId);

      if (existing && existing.user_key) {
        await extendLuarmorKey(existing.user_key, existing.auth_expire, hours);
        scriptKey = existing.user_key;
        console.log(`Extended Luarmor key for user ${req.session.userId} by +${hours}h`);
      }
    } catch (luarmorErr) {
      console.error('Luarmor extend error (non-fatal):', luarmorErr.message);
    }

    const updatedUser = await prepare('SELECT balance FROM users WHERE id = ?').get([req.session.userId]);

    console.log(`Extended booking ${activeBooking.id} by +${hours}h for user ${req.session.userId}`);

    logSlotPurchase({
      username: user.username,
      hours,
      cost,
      slotId: activeBooking.slot_id,
      extended: true,
      newBalance: parseFloat(updatedUser.balance),
    });

    return res.json({
      success: true,
      extended: true,
      booking_id: activeBooking.id,
      added_hours: hours,
      total_hours: newTotalHours,
      balance: parseFloat(updatedUser.balance),
      script_key: scriptKey,
    });
  }

  // ============ NEW BOOKING ============
  if (!slotId || slotId < 1) {
    return res.status(400).json({ error: 'Invalid slot ID' });
  }

  // ATOMIC slot claim — only one user can win this UPDATE
  // If two users race for the same slot, only one gets rowCount = 1
  const claimResult = await prepare(`
    UPDATE slots SET is_occupied = 1, current_user_id = ?, updated_at = NOW()
    WHERE id = ? AND is_occupied = 0
  `).run([req.session.userId, slotId]);

  if (claimResult.rowCount === 0) {
    return res.status(400).json({ error: 'Slot is already occupied or does not exist' });
  }

  const bookingId = uuidv4();
  const endTime = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  const transactionId = uuidv4();

  await prepare(`
    INSERT INTO bookings (id, user_id, slot_id, hours, cost, status, start_time, end_time)
    VALUES (?, ?, ?, ?, ?, 'active', NOW(), ?)
  `).run([bookingId, req.session.userId, slotId, hours, cost, endTime]);

  await prepare(`
    UPDATE users SET balance = balance - ? WHERE id = ?
  `).run([cost, req.session.userId]);

  // Now set the booking ID on the slot (user was already set in the atomic claim)
  await prepare(`
    UPDATE slots SET current_booking_id = ?, time_remaining = ?, updated_at = NOW()
    WHERE id = ?
  `).run([bookingId, `${hours}h 0m`, slotId]);

  await prepare(`
    INSERT INTO transactions (id, user_id, amount, type, description)
    VALUES (?, ?, ?, 'purchase', ?)
  `).run([transactionId, req.session.userId, -cost, `Booking ${hours}h on Slot #${slotId}`]);

  const updatedUser = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);

  // Luarmor integration - create or extend script key
  let scriptKey = updatedUser.luarmor_user_key || null;
  try {
    const discordId = updatedUser.discord_id;
    const existing = await getLuarmorUserByDiscordId(discordId);

    if (existing && existing.user_key) {
      // Extend existing key
      await extendLuarmorKey(existing.user_key, existing.auth_expire, hours);
      scriptKey = existing.user_key;
      await prepare('UPDATE users SET luarmor_user_key = ?, script_key = ? WHERE id = ?').run([existing.user_key, existing.user_key, req.session.userId]);
    } else {
      // Create new key expiring in `hours` from now
      const authExpire = Math.floor(Date.now() / 1000) + hours * 3600;
      const created = await createLuarmorKey(discordId, authExpire, `${updatedUser.username} - Aether`);
      if (created && created.user_key) {
        scriptKey = created.user_key;
        await prepare('UPDATE users SET luarmor_user_key = ?, script_key = ? WHERE id = ?').run([created.user_key, created.user_key, req.session.userId]);
      }
    }
  } catch (luarmorErr) {
    console.error('Luarmor integration error (non-fatal):', luarmorErr.message);
  }

  logSlotPurchase({
    username: updatedUser.username,
    hours,
    cost,
    slotId,
    extended: false,
    newBalance: parseFloat(updatedUser.balance),
  });

  res.json({
    success: true,
    extended: false,
    booking_id: bookingId,
    balance: parseFloat(updatedUser.balance),
    script_key: scriptKey,
  });
});

router.post('/:id/complete', requireAuth, async (req, res) => {
  const { id } = req.params;

  const booking = await prepare('SELECT * FROM bookings WHERE id = ? AND user_id = ?').get([id, req.session.userId]);

  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }

  await prepare(`
    UPDATE bookings SET status = 'completed', end_time = NOW() WHERE id = ?
  `).run([id]);

  await prepare(`
    UPDATE slots SET is_occupied = 0, current_booking_id = NULL, current_user_id = NULL, time_remaining = NULL, updated_at = NOW()
    WHERE current_booking_id = ?
  `).run([id]);

  // Clear script keys when booking completes
  await prepare(`
    UPDATE users SET script_key = NULL, luarmor_user_key = NULL WHERE id = ?
  `).run([req.session.userId]);

  res.json({ success: true });
});

export default router;
