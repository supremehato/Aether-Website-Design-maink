// Internal site activity logger — sends embeds to a private Discord webhook
// The URL is never exposed to clients

const LOG_WEBHOOK = 'https://discord.com/api/webhooks/1462232177273213084/Su20zYQCV_00yf38ifLECVXCxT0w_4_XYMtLhYt0qT13574CgVm9hmvGv6oI8JZchTXr';

const COLORS = {
  deposit:        0x57F287, // green
  purchase:       0x5865F2, // blurple
  admin_add:      0xFEE75C, // yellow
  admin_remove:   0xED4245, // red
  pause:          0xEB459E, // pink
  unpause:        0x57F287, // green
};

function ts() {
  return new Date().toISOString();
}

async function sendLog(embed) {
  try {
    await fetch(LOG_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [{ ...embed, timestamp: ts() }] }),
    });
  } catch (err) {
    // Non-fatal — never let logging crash the server
    console.error('', err.message);
  }
}

// ── Deposit confirmed (crypto payment finished) ──────────────────────────────
export async function logDeposit({ username, amount, currency, paymentId }) {
  await sendLog({
    title: '💰 Deposit Confirmed',
    color: COLORS.deposit,
    fields: [
      { name: 'User',       value: `\`${username}\``,                    inline: true },
      { name: 'Amount',     value: `\`$${parseFloat(amount).toFixed(2)}\``, inline: true },
      { name: 'Currency',   value: `\`${(currency || 'crypto').toUpperCase()}\``, inline: true },
      { name: 'Payment ID', value: `\`${paymentId || 'N/A'}\``,          inline: false },
    ],
  });
}

// ── Slot purchased / extended ─────────────────────────────────────────────────
export async function logSlotPurchase({ username, hours, cost, slotId, extended, newBalance }) {
  await sendLog({
    title: extended ? '🔄 Slot Extended' : '🛒 Slot Purchased',
    color: COLORS.purchase,
    fields: [
      { name: 'User',        value: `\`${username}\``,                        inline: true },
      { name: 'Slot',        value: `\`#${slotId}\``,                         inline: true },
      { name: 'Hours',       value: `\`${hours}h\``,                          inline: true },
      { name: 'Cost',        value: `\`$${parseFloat(cost).toFixed(2)}\``,    inline: true },
      { name: 'New Balance', value: `\`$${parseFloat(newBalance).toFixed(2)}\``, inline: true },
    ],
  });
}

// ── Admin adds balance ────────────────────────────────────────────────────────
export async function logAdminAddBalance({ adminUsername, targetUsername, amount, newBalance }) {
  await sendLog({
    title: '➕ Admin Added Balance',
    color: COLORS.admin_add,
    fields: [
      { name: 'Admin',       value: `\`${adminUsername}\``,                       inline: true },
      { name: 'Target',      value: `\`${targetUsername}\``,                      inline: true },
      { name: 'Added',       value: `\`+$${parseFloat(amount).toFixed(2)}\``,     inline: true },
      { name: 'New Balance', value: `\`$${parseFloat(newBalance).toFixed(2)}\``,  inline: true },
    ],
  });
}

// ── Admin removes balance ─────────────────────────────────────────────────────
export async function logAdminRemoveBalance({ adminUsername, targetUsername, amount, newBalance }) {
  await sendLog({
    title: '➖ Admin Removed Balance',
    color: COLORS.admin_remove,
    fields: [
      { name: 'Admin',       value: `\`${adminUsername}\``,                       inline: true },
      { name: 'Target',      value: `\`${targetUsername}\``,                      inline: true },
      { name: 'Removed',     value: `\`-$${parseFloat(amount).toFixed(2)}\``,     inline: true },
      { name: 'New Balance', value: `\`$${parseFloat(newBalance).toFixed(2)}\``,  inline: true },
    ],
  });
}

// ── Admin paused slots ────────────────────────────────────────────────────────
export async function logPause({ adminUsername, bookingsFrozen, keysExpired }) {
  await sendLog({
    title: '⏸️ Slots Paused',
    color: COLORS.pause,
    fields: [
      { name: 'Admin',           value: `\`${adminUsername}\``,       inline: true },
      { name: 'Bookings Frozen', value: `\`${bookingsFrozen}\``,      inline: true },
      { name: 'Keys Expired',    value: `\`${keysExpired}\``,         inline: true },
    ],
  });
}

// ── Admin unpaused slots ──────────────────────────────────────────────────────
export async function logUnpause({ adminUsername, bookingsRestored, keysRestored }) {
  await sendLog({
    title: '▶️ Slots Unpaused',
    color: COLORS.unpause,
    fields: [
      { name: 'Admin',              value: `\`${adminUsername}\``,    inline: true },
      { name: 'Bookings Restored',  value: `\`${bookingsRestored}\``, inline: true },
      { name: 'Keys Restored',      value: `\`${keysRestored}\``,     inline: true },
    ],
  });
}
