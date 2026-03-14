import axios from 'axios';

const LUARMOR_API = 'https://api.luarmor.net/v3';

function getHeaders() {
  return {
    'Authorization': process.env.LUARMOR_API_KEY,
    'Content-Type': 'application/json',
  };
}

function getProjectId() {
  return process.env.LUARMOR_PROJECT_ID;
}

/**
 * Look up an existing Luarmor user by Discord ID.
 * Returns the user object or null.
 */
export async function getLuarmorUserByDiscordId(discordId) {
  try {
    const response = await axios.get(
      `${LUARMOR_API}/projects/${getProjectId()}/users`,
      {
        params: { discord_id: discordId },
        headers: getHeaders(),
      }
    );
    const users = response.data?.users || response.data;
    if (Array.isArray(users) && users.length > 0) {
      return users[0];
    }
    return null;
  } catch (err) {
    console.error('Luarmor getLuarmorUserByDiscordId error:', err.response?.data || err.message);
    return null;
  }
}

/**
 * Create a new Luarmor key for a Discord user with a given expiry (unix seconds).
 * Returns { user_key } or null on failure.
 */
export async function createLuarmorKey(discordId, authExpire, note) {
  try {
    const response = await axios.post(
      `${LUARMOR_API}/projects/${getProjectId()}/users`,
      {
        discord_id: String(discordId),
        auth_expire: authExpire,
        note: note || `Aether booking`,
      },
      { headers: getHeaders() }
    );
    return response.data;
  } catch (err) {
    console.error('Luarmor createLuarmorKey error:', err.response?.data || err.message);
    return null;
  }
}

/**
 * Extend an existing Luarmor key's expiry by adding hours to now (or to current expiry if still active).
 * Returns updated user data or null.
 */
export async function extendLuarmorKey(userKey, currentAuthExpire, extraHours) {
  try {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const baseTime = currentAuthExpire && currentAuthExpire > nowSeconds
      ? currentAuthExpire
      : nowSeconds;
    const newExpire = baseTime + extraHours * 3600;

    const response = await axios.patch(
      `${LUARMOR_API}/projects/${getProjectId()}/users`,
      {
        user_key: userKey,
        auth_expire: newExpire,
      },
      { headers: getHeaders() }
    );
    return { ...response.data, auth_expire: newExpire };
  } catch (err) {
    console.error('Luarmor extendLuarmorKey error:', err.response?.data || err.message);
    return null;
  }
}
