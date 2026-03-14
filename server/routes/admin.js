import express from 'express';
import { prepare } from '../db-helpers.js';
import { pool } from '../database.js';
import { logAdminAddBalance, logAdminRemoveBalance, logPause, logUnpause } from '../discord-logger.js';

const router = express.Router();

// Admin Discord IDs (immutable — usernames can be changed for free!)
const ADMIN_DISCORD_IDS = [ // _corith
  '1379713447142490133',  // kxusk
  '1403440545866448906',  // temser403414
];

// Legacy username fallback — no longer needed, IDs are set
const ADMIN_USERNAMES_LEGACY = ['kxusk', 'temser403414'];

// Middleware to check if user is admin
function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  prepare('SELECT username, discord_id FROM users WHERE id = ?').get([req.session.userId])
    .then(user => {
      if (!user) {
        return res.status(403).json({ error: 'Admin access required' });
      }

      // PRIMARY CHECK: immutable Discord ID (cannot be faked)
      const isAdminById = ADMIN_DISCORD_IDS.includes(user.discord_id);

      // LEGACY FALLBACK: username check — ONLY if discord_id list is empty (migration period)
      // Once you add your discord_ids above, remove this fallback entirely
      const isAdminByName = ADMIN_DISCORD_IDS.length === 0 && ADMIN_USERNAMES_LEGACY.includes(user.username);

      if (!isAdminById && !isAdminByName) {
        console.warn(`[SECURITY] Non-admin user "${user.username}" (discord_id: ${user.discord_id}) attempted admin action`);
        return res.status(403).json({ error: 'Admin access required' });
      }

      // Log admin actions for audit trail
      console.log(`[ADMIN] Authorized: ${user.username} (discord_id: ${user.discord_id})`);
      next();
    })
    .catch(err => {
      console.error('Admin check error:', err);
      res.status(500).json({ error: 'Database error' });
    });
}

const LUARMOR_PROJECT_ID = process.env.LUARMOR_PROJECT_ID || '92175a2ce1992a048946a4f5bbe72327';

// Ensure pause_state and pause_booking_snapshots tables exist (PostgreSQL)
async function ensurePauseTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pause_state (
      id INTEGER PRIMARY KEY,
      is_paused INTEGER DEFAULT 0,
      paused_at TIMESTAMPTZ,
      paused_by TEXT
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS pause_booking_snapshots (
      id SERIAL PRIMARY KEY,
      booking_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      luarmor_user_key TEXT,
      remaining_seconds INTEGER NOT NULL,
      paused_at TIMESTAMPTZ NOT NULL
    )
  `);
  const { rows: colCheck } = await pool.query(`
    SELECT data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pause_booking_snapshots' AND column_name = 'booking_id'
  `);
  if (colCheck.length > 0 && colCheck[0].data_type !== 'text' && colCheck[0].data_type !== 'character varying') {
    await pool.query('DROP TABLE pause_booking_snapshots');
    await pool.query(`
      CREATE TABLE pause_booking_snapshots (
        id SERIAL PRIMARY KEY,
        booking_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        luarmor_user_key TEXT,
        remaining_seconds INTEGER NOT NULL,
        paused_at TIMESTAMPTZ NOT NULL
      )
    `);
  }
  await pool.query(`
    INSERT INTO pause_state (id, is_paused)
    VALUES (1, 0)
    ON CONFLICT (id) DO NOTHING
  `);
}

// Check if current user is admin — used by frontend instead of hardcoding usernames
router.get('/check', async (req, res) => {
  if (!req.session.userId) {
    return res.json({ isAdmin: false });
  }

  try {
    const user = await prepare('SELECT username, discord_id FROM users WHERE id = ?').get([req.session.userId]);
    if (!user) {
      return res.json({ isAdmin: false });
    }

    const isAdminById = ADMIN_DISCORD_IDS.includes(user.discord_id);
    const isAdminByName = ADMIN_DISCORD_IDS.length === 0 && ADMIN_USERNAMES_LEGACY.includes(user.username);

    res.json({ isAdmin: isAdminById || isAdminByName });
  } catch (err) {
    console.error('Admin check endpoint error:', err);
    res.json({ isAdmin: false });
  }
});

// Get pause status — available to ALL users (no auth needed for sync)
router.get('/pause-status', async (req, res) => {
  try {
    await ensurePauseTable();
    const { rows } = await pool.query('SELECT * FROM pause_state WHERE id = 1');
    const pauseState = rows[0];

    res.json({
      isPaused: pauseState ? Boolean(pauseState.is_paused) : false,
      pausedAt: pauseState?.paused_at || null,
      pausedBy: pauseState?.paused_by || null
    });
  } catch (error) {
    console.error('Pause status error:', error);
    res.json({ isPaused: false, pausedAt: null, pausedBy: null });
  }
});

// Toggle pause state — per-booking remaining time logic
// PAUSE: Memorize remaining time for each booking, set Luarmor keys to expired
// UNPAUSE: Restore each booking end_time and key expiry = now + their stored remaining_seconds
router.post('/pause', requireAdmin, async (req, res) => {
  try {
    const user = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    if (!user) {
      return res.status(403).json({ error: 'User not found' });
    }

    await ensurePauseTable();

    const { rows } = await pool.query('SELECT * FROM pause_state WHERE id = 1');
    const current = rows[0];

    if (current && current.is_paused) {
      // ============ UNPAUSE ============
      const now = new Date();
      const nowUnix = Math.floor(now.getTime() / 1000);
      const pauseAt = current.paused_at;

      const { rows: snapshots } = await pool.query(
        'SELECT booking_id, user_id, luarmor_user_key, remaining_seconds FROM pause_booking_snapshots WHERE paused_at = $1',
        [pauseAt]
      );

      let bookingsUpdated = 0;
      let keysRestored = 0;

      for (const snap of snapshots) {
        const { booking_id, user_id, luarmor_user_key, remaining_seconds } = snap;
        const newEndTime = new Date(now.getTime() + remaining_seconds * 1000);
        const newExpiryUnix = nowUnix + remaining_seconds;

        await pool.query('UPDATE bookings SET end_time = $1::timestamptz WHERE id = $2', [newEndTime.toISOString(), booking_id]);
        bookingsUpdated++;

        if (luarmor_user_key) {
          try {
            await fetch(`https://api.luarmor.net/v3/projects/${LUARMOR_PROJECT_ID}/users`, {
              method: 'PATCH',
              headers: {
                'Authorization': process.env.LUARMOR_API_KEY,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                user_key: luarmor_user_key,
                auth_expire: newExpiryUnix
              })
            });
            keysRestored++;
            console.log(`  Restored key for user ${user_id}: expires in ${(remaining_seconds / 3600).toFixed(2)}h`);
          } catch (err) {
            console.error(`  Failed to restore key for user ${user_id}:`, err.message);
          }
        }
      }

      await pool.query('DELETE FROM pause_booking_snapshots WHERE paused_at = $1', [pauseAt]);
      await pool.query('UPDATE pause_state SET is_paused = 0, paused_at = NULL, paused_by = NULL WHERE id = 1');

      console.log(`Unpaused — ${bookingsUpdated} bookings restored, ${keysRestored} keys set to expire from now`);

      logUnpause({
        adminUsername: user.username,
        bookingsRestored: bookingsUpdated,
        keysRestored,
      });

      res.json({
        success: true,
        isPaused: false,
        message: `Unpaused. ${bookingsUpdated} bookings and ${keysRestored} keys restored with their remaining time.`,
        bookingsUpdated,
        keysRestored
      });

    } else {
      // ============ PAUSE ============
      const now = new Date();
      const nowIso = now.toISOString();

      let activeBookings;
      try {
        const result = await pool.query(`
          SELECT b.id as booking_id, b.user_id, b.end_time, u.luarmor_user_key
          FROM bookings b
          JOIN users u ON u.id = b.user_id
          WHERE b.status = $1 AND b.end_time IS NOT NULL
        `, ['active']);
        activeBookings = result.rows;
      } catch (poolErr) {
        console.warn('Pool query for activeBookings failed, trying prepare:', poolErr.message);
        activeBookings = await prepare(`
          SELECT b.id as booking_id, b.user_id, b.end_time, u.luarmor_user_key
          FROM bookings b
          JOIN users u ON u.id = b.user_id
          WHERE b.status = 'active' AND b.end_time IS NOT NULL
        `).all();
      }

      let snapshotsCreated = 0;
      let keysExpired = 0;

      for (const row of activeBookings) {
        const endTime = new Date(row.end_time);
        const remainingMs = Math.max(0, endTime.getTime() - now.getTime());
        const remainingSeconds = Math.floor(remainingMs / 1000);

        await pool.query(
          `INSERT INTO pause_booking_snapshots (booking_id, user_id, luarmor_user_key, remaining_seconds, paused_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [row.booking_id, row.user_id, row.luarmor_user_key || null, remainingSeconds, nowIso]
        );
        snapshotsCreated++;

        if (row.luarmor_user_key) {
          try {
            await fetch(`https://api.luarmor.net/v3/projects/${LUARMOR_PROJECT_ID}/users`, {
              method: 'PATCH',
              headers: {
                'Authorization': process.env.LUARMOR_API_KEY,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                user_key: row.luarmor_user_key,
                auth_expire: 1
              })
            });
            keysExpired++;
            console.log(`  Expired key for user ${row.user_id} (had ${(remainingSeconds / 3600).toFixed(2)}h left)`);
          } catch (err) {
            console.error(`  Failed to expire key for user ${row.user_id}:`, err.message);
          }
        }
      }

      await pool.query(
        'UPDATE pause_state SET is_paused = 1, paused_at = $1, paused_by = $2 WHERE id = 1',
        [nowIso, user.username]
      );

      console.log(`Paused by ${user.username} at ${nowIso} — ${snapshotsCreated} bookings snapshotted, ${keysExpired} keys expired`);

      logPause({
        adminUsername: user.username,
        bookingsFrozen: snapshotsCreated,
        keysExpired,
      });

      res.json({
        success: true,
        isPaused: true,
        message: `Paused. ${snapshotsCreated} bookings frozen, ${keysExpired} keys expired.`,
        snapshotsCreated,
        keysExpired
      });
    }
  } catch (error) {
    console.error('Pause toggle error:', error);
    res.status(500).json({
      error: 'Failed to toggle pause state',
      details: error.message,
      ...(process.env.NODE_ENV !== 'production' && { stack: error.stack })
    });
  }
});

// Initialize pause system
router.post('/init', requireAdmin, async (req, res) => {
  try {
    await ensurePauseTable();
    res.json({ success: true, message: 'Pause system initialized' });
  } catch (error) {
    console.error('Pause init error:', error);
    res.status(500).json({ error: 'Failed to initialize pause system' });
  }
});

// Add credits to any user by Discord username (admin-only) we had vibecoders bud
router.post('/add-credits', requireAdmin, async (req, res) => {
  try {
    const { username, amount } = req.body;

    // Validate inputs
    if (!username || typeof username !== 'string') {
      return res.status(400).json({ error: 'Username is required' });
    }

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Invalid username format' });
    }

    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0 || parsedAmount > 10000) {
      return res.status(400).json({ error: 'Amount must be between $0.01 and $10,000' });
    }

    // Find the user by Discord username
    const targetUser = await prepare(
      'SELECT id, username, balance FROM users WHERE LOWER(username) = ?'
    ).get([cleanUsername]);

    if (!targetUser) {
      return res.status(404).json({ error: `User "${cleanUsername}" not found` });
    }

    // Add credits
    await prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run([parsedAmount, targetUser.id]);

    // Log the transaction
    const { v4: uuidv4 } = await import('uuid');
    const adminUser = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    await prepare(
      'INSERT INTO transactions (id, user_id, amount, type, description) VALUES (?, ?, ?, ?, ?)'
    ).run([
      uuidv4(),
      targetUser.id,
      parsedAmount,
      'admin_credit',
      `Admin credit by ${adminUser.username}: +$${parsedAmount.toFixed(2)}`
    ]);

    const updated = await prepare('SELECT balance FROM users WHERE id = ?').get([targetUser.id]);

    console.log(`[ADMIN] ${adminUser.username} added $${parsedAmount.toFixed(2)} to ${cleanUsername} (new balance: $${parseFloat(updated.balance).toFixed(2)})`);

    logAdminAddBalance({
      adminUsername: adminUser.username,
      targetUsername: cleanUsername,
      amount: parsedAmount,
      newBalance: parseFloat(updated.balance),
    });

    res.json({
      success: true,
      message: `Added $${parsedAmount.toFixed(2)} to ${cleanUsername}. New balance: $${parseFloat(updated.balance).toFixed(2)}`,
      newBalance: parseFloat(updated.balance)
    });
  } catch (error) {
    console.error('Add credits error:', error);
    res.status(500).json({ error: 'Failed to add credits' });
  }
});

// Add a new slot (admin-only)
router.post('/add-slot', requireAdmin, async (req, res) => {
  try {
    // Get current max slot ID
    const result = await pool.query('SELECT COALESCE(MAX(id), 0) as max_id FROM slots');
    const nextId = parseInt(result.rows[0].max_id) + 1;

    await pool.query(
      'INSERT INTO slots (id, is_occupied, current_booking_id, current_user_id) VALUES ($1, 0, NULL, NULL)',
      [nextId]
    );

    const adminUser = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    console.log(`[ADMIN] ${adminUser.username} added Slot #${nextId}`);

    res.json({ success: true, message: `Slot #${nextId} added`, slotId: nextId });
  } catch (error) {
    console.error('Add slot error:', error);
    res.status(500).json({ error: 'Failed to add slot' });
  }
});

// Remove the last empty slot (admin-only)
router.post('/remove-slot', requireAdmin, async (req, res) => {
  try {
    // Get the highest slot ID
    const result = await pool.query('SELECT id, is_occupied FROM slots ORDER BY id DESC LIMIT 1');

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'No slots to remove' });
    }

    const lastSlot = result.rows[0];

    if (lastSlot.is_occupied) {
      return res.status(400).json({ error: `Slot #${lastSlot.id} is currently occupied. Wait for the session to end.` });
    }

    // Don't allow removing below 1 slot
    const countResult = await pool.query('SELECT COUNT(*) as count FROM slots');
    if (parseInt(countResult.rows[0].count) <= 1) {
      return res.status(400).json({ error: 'Must have at least 1 slot' });
    }

    await pool.query('DELETE FROM slots WHERE id = $1', [lastSlot.id]);

    const adminUser = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    console.log(`[ADMIN] ${adminUser.username} removed Slot #${lastSlot.id}`);

    res.json({ success: true, message: `Slot #${lastSlot.id} removed` });
  } catch (error) {
    console.error('Remove slot error:', error);
    res.status(500).json({ error: 'Failed to remove slot' });
  }
});

// ==========================================
// ADMIN TOOLS
// ==========================================

// Lookup user balance + booking history
router.post('/lookup-user', requireAdmin, async (req, res) => {
  try {
    const { username } = req.body;
    if (!username || typeof username !== 'string') {
      return res.status(400).json({ error: 'Username is required' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const targetUser = await prepare(
      'SELECT id, username, discord_id, balance, created_at FROM users WHERE LOWER(username) = ?'
    ).get([cleanUsername]);

    if (!targetUser) {
      return res.status(404).json({ error: `User "${cleanUsername}" not found` });
    }

    // Get booking history
    const bookings = await prepare(`
      SELECT id, slot_id, hours, cost, status, created_at, end_time
      FROM bookings WHERE user_id = ? ORDER BY created_at DESC LIMIT 20
    `).all([targetUser.id]);

    // Get credit history (admin credits added to this user)
    const credits = await prepare(`
      SELECT id, amount, description, created_at
      FROM transactions WHERE user_id = ? AND type = 'admin_credit' ORDER BY created_at DESC LIMIT 20
    `).all([targetUser.id]);

    // Get completed payment history (deposits + purchases, NOT pending)
    const payments = await prepare(`
      SELECT id, amount, type, description, created_at
      FROM transactions WHERE user_id = ? AND type IN ('deposit', 'purchase') ORDER BY created_at DESC LIMIT 30
    `).all([targetUser.id]);

    res.json({
      success: true,
      user: {
        id: targetUser.id,
        username: targetUser.username,
        discord_id: targetUser.discord_id,
        balance: parseFloat(targetUser.balance),
        created_at: targetUser.created_at
      },
      bookings: bookings.map(b => ({
        id: b.id,
        slotId: b.slot_id,
        hours: b.hours,
        cost: parseFloat(b.cost),
        status: b.status,
        date: new Date(b.created_at).toLocaleString(),
        endTime: b.end_time
      })),
      credits: credits.map(c => ({
        id: c.id,
        amount: parseFloat(c.amount),
        description: c.description,
        date: new Date(c.created_at).toLocaleString()
      })),
      payments: payments.map(p => ({
        id: p.id,
        amount: parseFloat(p.amount),
        type: p.type,
        description: p.description,
        date: new Date(p.created_at).toLocaleString()
      }))
    });
  } catch (error) {
    console.error('Lookup user error:', error);
    res.status(500).json({ error: 'Failed to lookup user' });
  }
});

// Get admin credit log (all admin_credit transactions across all users)
router.get('/credit-logs', requireAdmin, async (req, res) => {
  try {
    const logs = await pool.query(`
      SELECT t.id, t.amount, t.description, t.created_at, u.username as target_username
      FROM transactions t
      JOIN users u ON u.id = t.user_id
      WHERE t.type = 'admin_credit'
      ORDER BY t.created_at DESC
      LIMIT 50
    `);

    res.json({
      success: true,
      logs: logs.rows.map(l => ({
        id: l.id,
        amount: parseFloat(l.amount),
        description: l.description,
        targetUsername: l.target_username,
        date: new Date(l.created_at).toLocaleString()
      }))
    });
  } catch (error) {
    console.error('Credit logs error:', error);
    res.status(500).json({ error: 'Failed to fetch credit logs' });
  }
});

// Cancel a user's active booking (admin-only)
router.post('/cancel-booking', requireAdmin, async (req, res) => {
  try {
    const { username } = req.body;
    if (!username || typeof username !== 'string') {
      return res.status(400).json({ error: 'Username is required' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const targetUser = await prepare(
      'SELECT id, username FROM users WHERE LOWER(username) = ?'
    ).get([cleanUsername]);

    if (!targetUser) {
      return res.status(404).json({ error: `User "${cleanUsername}" not found` });
    }

    // Find active booking
    const activeBooking = await prepare(
      'SELECT id, slot_id FROM bookings WHERE user_id = ? AND status = ?'
    ).get([targetUser.id, 'active']);

    if (!activeBooking) {
      return res.status(400).json({ error: `No active booking found for ${cleanUsername}` });
    }

    // Cancel the booking
    await prepare('UPDATE bookings SET status = ? WHERE id = ?').run(['completed', activeBooking.id]);

    // Free up the slot
    await prepare(
      'UPDATE slots SET is_occupied = 0, current_user_id = NULL, current_booking_id = NULL WHERE id = ?'
    ).run([activeBooking.slot_id]);

    const adminUser = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    console.log(`[ADMIN] ${adminUser.username} cancelled booking for ${cleanUsername} (slot #${activeBooking.slot_id})`);

    res.json({
      success: true,
      message: `Cancelled ${cleanUsername}'s booking on Slot #${activeBooking.slot_id}`
    });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
});

// Remove credits from a user (admin-only)
router.post('/remove-credits', requireAdmin, async (req, res) => {
  try {
    const { username, amount } = req.body;

    if (!username || typeof username !== 'string') {
      return res.status(400).json({ error: 'Username is required' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const parsedAmount = parseFloat(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Amount must be positive' });
    }

    const targetUser = await prepare(
      'SELECT id, username, balance FROM users WHERE LOWER(username) = ?'
    ).get([cleanUsername]);

    if (!targetUser) {
      return res.status(404).json({ error: `User "${cleanUsername}" not found` });
    }

    const currentBalance = parseFloat(targetUser.balance);
    const newBalance = Math.max(0, currentBalance - parsedAmount);
    const actualRemoved = currentBalance - newBalance;

    await prepare('UPDATE users SET balance = ? WHERE id = ?').run([newBalance, targetUser.id]);

    // Log the transaction
    const { v4: uuidv4 } = await import('uuid');
    const adminUser = await prepare('SELECT username FROM users WHERE id = ?').get([req.session.userId]);
    await prepare(
      'INSERT INTO transactions (id, user_id, amount, type, description) VALUES (?, ?, ?, ?, ?)'
    ).run([
      uuidv4(),
      targetUser.id,
      -actualRemoved,
      'admin_credit',
      `Admin debit by ${adminUser.username}: -$${actualRemoved.toFixed(2)}`
    ]);

    console.log(`[ADMIN] ${adminUser.username} removed $${actualRemoved.toFixed(2)} from ${cleanUsername} (new balance: $${newBalance.toFixed(2)})`);

    logAdminRemoveBalance({
      adminUsername: adminUser.username,
      targetUsername: cleanUsername,
      amount: actualRemoved,
      newBalance,
    });

    res.json({
      success: true,
      message: `Removed $${actualRemoved.toFixed(2)} from ${cleanUsername}. New balance: $${newBalance.toFixed(2)}`,
      newBalance
    });
  } catch (error) {
    console.error('Remove credits error:', error);
    res.status(500).json({ error: 'Failed to remove credits' });
  }
});

export default router;
