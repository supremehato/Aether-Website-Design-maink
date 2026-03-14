import express from 'express';
import { prepare } from '../db-helpers.js';

const router = express.Router();

function calcTimeRemaining(endTime) {
  if (!endTime) return null;
  const msLeft = new Date(endTime).getTime() - Date.now();
  if (msLeft <= 0) return '0h 0m';
  const totalMinutes = Math.floor(msLeft / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours}h ${minutes}m`;
}

// Check if system is paused
async function getIsPaused() {
  try {
    const pauseState = await prepare('SELECT is_paused FROM pause_state WHERE id = ?').get([1]);
    return pauseState ? Boolean(pauseState.is_paused) : false;
  } catch {
    return false;
  }
}

router.get('/', async (req, res) => {
  const isPaused = await getIsPaused();

  const slots = await prepare(`
    SELECT s.*, u.username, u.discord_id, u.avatar, b.end_time as booking_end_time
    FROM slots s
    LEFT JOIN users u ON s.current_user_id = u.id
    LEFT JOIN bookings b ON s.current_booking_id = b.id
    ORDER BY s.id
  `).all([]);

  // Auto-complete expired bookings — but NOT when system is paused
  if (!isPaused) {
    for (const s of slots) {
      if (s.is_occupied && s.booking_end_time) {
        const msLeft = new Date(s.booking_end_time).getTime() - Date.now();
        if (msLeft <= 0) {
          await prepare(`UPDATE bookings SET status = 'completed', end_time = NOW() WHERE id = ?`).run([s.current_booking_id]);
          await prepare(`UPDATE slots SET is_occupied = 0, current_booking_id = NULL, current_user_id = NULL, time_remaining = NULL WHERE id = ?`).run([s.id]);
          s.is_occupied = 0;
          s.username = null;
          s.booking_end_time = null;
          s.current_booking_id = null;
        }
      }
    }
  }

  res.json({
    isPaused,
    slots: slots.map(s => ({
      id: s.id,
      isOccupied: Boolean(s.is_occupied),
      username: s.username || null,
      discord_id: s.discord_id || null,
      avatar: s.avatar || null,
      timeRemaining: s.is_occupied ? (isPaused ? 'Paused' : calcTimeRemaining(s.booking_end_time)) : null,
      endTime: s.booking_end_time || null,
      bookingId: s.current_booking_id || null,
    }))
  });
});

router.get('/:id', async (req, res) => {
  const { id } = req.params;

  const slots = await prepare(`
    SELECT 
      s.*,
      u.username,
      u.discord_id,
      u.avatar,
      b.hours,
      b.start_time
    FROM slots s
    LEFT JOIN users u ON s.current_user_id = u.id
    LEFT JOIN bookings b ON s.current_booking_id = b.id
    ORDER BY s.id
  `).all([]);

  const slot = slots.find(s => s.id === parseInt(id));

  if (!slot) {
    return res.status(404).json({ error: 'Slot not found' });
  }

  res.json({
    id: slot.id,
    isOccupied: Boolean(slot.is_occupied),
    username: slot.username || null,
    discord_id: slot.discord_id || null,
    avatar: slot.avatar || null,
    timeRemaining: slot.time_remaining || null,
    bookingId: slot.current_booking_id || null,
    hours: slot.hours || null,
    endTime: slot.end_time || null,
  });
});

export default router;
