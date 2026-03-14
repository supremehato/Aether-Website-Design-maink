import express from 'express';
import { prepare } from '../db-helpers.js';
import { v4 as uuidv4 } from 'uuid';
import { getLuarmorUserByDiscordId } from '../luarmor.js';

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

router.get('/profile', requireAuth, async (req, res) => {
  let user = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Auto-sync Luarmor key if missing
  if (!user.script_key) {
    try {
      const luarmorUser = await getLuarmorUserByDiscordId(user.discord_id);
      if (luarmorUser && luarmorUser.user_key) {
        await prepare('UPDATE users SET script_key = ?, luarmor_user_key = ? WHERE id = ?')
          .run([luarmorUser.user_key, luarmorUser.user_key, user.id]);
        user = await prepare('SELECT * FROM users WHERE id = ?').get([user.id]);
      }
    } catch (e) {
      console.error('Luarmor sync error (non-fatal):', e.message);
    }
  }

  res.json({
    id: user.id,
    discord_id: user.discord_id,
    username: user.username,
    discriminator: user.discriminator,
    avatar: user.avatar,
    email: user.email,
    balance: parseFloat(user.balance),
    created_at: user.created_at,
    script_key: user.script_key || null,
    luarmor_user_key: user.luarmor_user_key || null,
  });
});

// REMOVED: /balance/add was a critical vulnerability — any user could add free money
// Balance is now ONLY added via:
// 1. Verified crypto payment webhook (/api/payment/webhook)
// 2. Admin credits (/api/admin/add-credits)


router.post('/script-key', requireAuth, async (req, res) => {
  const { script_key } = req.body;
  if (!script_key) return res.status(400).json({ error: 'script_key required' });

  await prepare('UPDATE users SET script_key = ?, luarmor_user_key = ? WHERE id = ?')
    .run([script_key, script_key, req.session.userId]);

  res.json({ success: true, script_key });
});

router.post('/sync-script-key', requireAuth, async (req, res) => {
  const user = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);
  try {
    const luarmorUser = await getLuarmorUserByDiscordId(user.discord_id);
    if (luarmorUser && luarmorUser.user_key) {
      await prepare('UPDATE users SET script_key = ?, luarmor_user_key = ? WHERE id = ?')
        .run([luarmorUser.user_key, luarmorUser.user_key, user.id]);
      return res.json({ success: true, script_key: luarmorUser.user_key });
    }
    res.json({ success: false, message: 'No Luarmor key found for this Discord ID' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/reset-hwid', requireAuth, async (req, res) => {
  const { script_key } = req.body;

  if (!script_key) {
    return res.status(400).json({ error: 'script_key required' });
  }

  try {
    const response = await fetch('https://api.luarmor.net/v3/projects/92175a2ce1992a048946a4f5bbe72327/users/resethwid', {
      method: 'POST',
      headers: {
        'Authorization': process.env.LUARMOR_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ user_key: script_key })
    });

    const result = await response.json();

    if (result.success) {
      res.json({ success: true, message: 'HWID reset successfully' });
    } else {
      res.status(400).json({ error: result.message || 'Failed to reset HWID' });
    }
  } catch (error) {
    console.error('HWID reset error:', error);
    res.status(500).json({ error: 'Failed to reset HWID' });
  }
});

router.get('/stats', requireAuth, async (req, res) => {
  const bookings = await prepare(`
    SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC
  `).all([req.session.userId]);

  const totalHours = bookings.reduce((sum, b) => sum + b.hours, 0);
  const totalSpent = bookings.reduce((sum, b) => sum + b.cost, 0);

  res.json({
    total_bookings: bookings.length,
    total_hours: totalHours,
    total_spent: totalSpent,
    recent_bookings: bookings.slice(0, 5)
  });
});

export default router;
