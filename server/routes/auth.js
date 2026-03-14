import express from 'express';
import axios from 'axios';
import { prepare } from '../db-helpers.js';

const router = express.Router();

const DISCORD_API = 'https://discord.com/api/v10';

router.post('/discord/callback', async (req, res) => {
  const CLIENT_ID = process.env.DISCORD_CLIENT_ID || process.env.VITE_DISCORD_CLIENT_ID;
  const CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || process.env.VITE_DISCORD_CLIENT_SECRET;
  const REDIRECT_URI = process.env.DISCORD_REDIRECT_URI || process.env.VITE_DISCORD_REDIRECT_URI;
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: 'Authorization code is required' });
  }

  try {
    const tokenResponse = await axios.post(
      `${DISCORD_API}/oauth2/token`,
      new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: REDIRECT_URI,
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const { access_token } = tokenResponse.data;

    const userResponse = await axios.get(`${DISCORD_API}/users/@me`, {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    const discordUser = userResponse.data;

    const existingUser = await prepare('SELECT * FROM users WHERE discord_id = ?').get([discordUser.id]);

    let user;
    if (!existingUser) {
      await prepare(`
        INSERT INTO users (discord_id, username, discriminator, avatar, email, balance)
        VALUES (?, ?, ?, ?, ?, 0.00)
      `).run([discordUser.id, discordUser.username, discordUser.discriminator || '0', discordUser.avatar, discordUser.email]);

      user = await prepare('SELECT * FROM users WHERE discord_id = ?').get([discordUser.id]);
      req.session.userId = user.id;
      req.session.discordId = user.discord_id;
    } else {
      await prepare(`
        UPDATE users 
        SET username = ?, discriminator = ?, avatar = ?, email = ?, updated_at = NOW()
        WHERE id = ?
      `).run([discordUser.username, discordUser.discriminator || '0', discordUser.avatar, discordUser.email, existingUser.id]);

      user = await prepare('SELECT * FROM users WHERE id = ?').get([existingUser.id]);
      req.session.userId = existingUser.id;
      req.session.discordId = existingUser.discord_id;
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        discord_id: user.discord_id,
        username: user.username,
        discriminator: user.discriminator,
        avatar: user.avatar,
        email: user.email,
        balance: user.balance,
      },
    });
  } catch (error) {
    console.error('Discord OAuth error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Authentication failed',
      details: error.response?.data || error.message 
    });
  }
});

router.get('/session', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const user = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);
  
  if (!user) {
    req.session.destroy();
    return res.status(401).json({ error: 'User not found' });
  }

  res.json({
    user: {
      id: user.id,
      discord_id: user.discord_id,
      username: user.username,
      discriminator: user.discriminator,
      avatar: user.avatar,
      email: user.email,
      balance: user.balance,
    },
  });
});

router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ success: true });
  });
});

export default router;
