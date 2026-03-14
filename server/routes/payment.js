import express from 'express';
import axios from 'axios';
import crypto from 'crypto';
import { prepare } from '../db-helpers.js';
import { v4 as uuidv4 } from 'uuid';
import { logDeposit } from '../discord-logger.js';

const router = express.Router();

const NOWPAYMENTS_API = 'https://api.nowpayments.io/v1';
const IPN_SECRET = process.env.NOWPAYMENTS_IPN_SECRET;

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

// Helper to strip trailing slash from base URL
function getBaseUrl() {
  const url = process.env.VITE_API_URL || 'https://aetherfinder.store';
  return url.replace(/\/+$/, '');
}

// Helper to sort object keys recursively (required by NOWPayments IPN)
function sortObject(obj) {
  if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
    return obj;
  }
  const sorted = {};
  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    sorted[key] = sortObject(obj[key]);
  }
  return sorted;
}

// Get available currencies (hardcoded to BTC, LTC, ETH)
router.get('/currencies', async (req, res) => {
  // Only these 3 cryptocurrencies are configured
  res.json(['btc', 'ltc', 'eth']);
});

// Get minimum payment amount for a currency
router.get('/min-amount/:currency', async (req, res) => {
  try {
    const { currency } = req.params;
    const API_KEY = process.env.NOWPAYMENTS_API_KEY;
    const response = await axios.get(`${NOWPAYMENTS_API}/min-amount`, {
      params: { currency_from: currency, currency_to: 'usd' },
      headers: { 'x-api-key': API_KEY }
    });
    res.json(response.data);
  } catch (error) {
    console.error('Failed to fetch min amount:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to fetch minimum amount' });
  }
});

// Create payment invoice
router.post('/create-invoice', requireAuth, async (req, res) => {
  const API_KEY = process.env.NOWPAYMENTS_API_KEY;

  if (!API_KEY) {
    return res.status(500).json({ error: 'Payment system not configured' });
  }

  try {
    const { amount, currency } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    if (!currency) {
      return res.status(400).json({ error: 'Currency is required' });
    }

    const user = await prepare('SELECT * FROM users WHERE id = ?').get([req.session.userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Create transaction record
    const transactionId = uuidv4();
    await prepare(`
      INSERT INTO transactions (id, user_id, amount, type, description)
      VALUES (?, ?, ?, 'pending_deposit', ?)
    `).run([transactionId, user.id, amount, `Crypto payment - ${currency.toUpperCase()}`]);

    const baseUrl = getBaseUrl();

    // Create direct payment with NOWPayments (returns pay_address, pay_amount directly)
    const paymentPayload = {
      price_amount: amount,
      price_currency: 'usd',
      pay_currency: currency,
      ipn_callback_url: `${baseUrl}/api/payment/webhook`,
      order_id: transactionId,
      order_description: `Add $${amount} to Aether balance`,
    };

    console.log('Creating NOWPayments payment:', paymentPayload);

    const response = await axios.post(
      `${NOWPAYMENTS_API}/payment`,
      paymentPayload,
      {
        headers: {
          'x-api-key': API_KEY,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('NOWPayments response:', JSON.stringify(response.data));

    const payAddress = response.data.pay_address;
    const qrCode = payAddress
      ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(payAddress)}`
      : null;

    res.json({
      success: true,
      payment_id: response.data.payment_id,
      pay_address: payAddress,
      pay_amount: response.data.pay_amount,
      currency: response.data.pay_currency,
      transaction_id: transactionId,
      payment_status: response.data.payment_status,
      qr_code: qrCode,
    });

  } catch (error) {
    console.error('Failed to create invoice:', error.response?.data || error.message);
    console.error('Full error:', error);
    res.status(500).json({
      error: 'Failed to create payment invoice',
      details: error.response?.data?.message || error.message
    });
  }
});

// Webhook handler for payment notifications
router.post('/webhook', async (req, res) => {
  try {
    const payload = req.body;

    console.log('📩 Payment webhook received:', JSON.stringify(payload, null, 2));

    // Verify IPN signature if secret is set
    if (IPN_SECRET) {
      const receivedSignature = req.headers['x-nowpayments-sig'];

      if (!receivedSignature) {
        console.error('❌ Missing webhook signature header');
        return res.status(401).json({ error: 'Missing signature' });
      }

      // NOWPayments requires sorting the JSON keys alphabetically before hashing
      const sortedPayload = sortObject(payload);
      const hmacString = JSON.stringify(sortedPayload);
      const expectedSignature = crypto
        .createHmac('sha512', IPN_SECRET)
        .update(hmacString)
        .digest('hex');

      if (receivedSignature !== expectedSignature) {
        console.error('❌ Invalid webhook signature:', {
          received: receivedSignature,
          expected: expectedSignature,
          payload_keys: Object.keys(payload).sort()
        });
        return res.status(401).json({ error: 'Invalid signature' });
      }

      console.log('✅ Webhook signature verified');
    }

    const { payment_status, order_id, price_amount, actually_paid, payment_id } = payload;

    console.log('🔄 Processing webhook:', {
      status: payment_status,
      order_id,
      amount: price_amount,
      payment_id
    });

    // Find the transaction
    const transaction = await prepare('SELECT * FROM transactions WHERE id = ?').get([order_id]);

    if (!transaction) {
      console.error('❌ Transaction not found:', order_id);
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // Only process if it's still a pending deposit (avoid double-crediting)
    if (transaction.type !== 'pending_deposit') {
      console.log(`ℹ️ Transaction ${order_id} already processed (type: ${transaction.type}), skipping`);
      return res.status(200).json({ success: true, message: 'Already processed' });
    }

    // Update transaction based on payment status
    if (payment_status === 'finished' || payment_status === 'confirmed') {
      // Payment successful - add balance to user
      const amountToAdd = parseFloat(price_amount);

      await prepare(`
        UPDATE users 
        SET balance = balance + ? 
        WHERE id = ?
      `).run([amountToAdd, transaction.user_id]);

      await prepare(`
        UPDATE transactions 
        SET type = 'deposit', description = ? 
        WHERE id = ?
      `).run([`Crypto payment completed - $${price_amount} (paid: ${actually_paid || price_amount})`, order_id]);

      console.log(`✅ Payment confirmed for user ${transaction.user_id}: +$${amountToAdd}`);

      // Log to Discord
      const depUser = await prepare('SELECT username FROM users WHERE id = ?').get([transaction.user_id]);
      logDeposit({
        username: depUser?.username || `user#${transaction.user_id}`,
        amount: amountToAdd,
        currency: payload.pay_currency || 'crypto',
        paymentId: payment_id,
      });

    } else if (payment_status === 'failed' || payment_status === 'expired' || payment_status === 'refunded') {
      // Payment failed
      await prepare(`
        UPDATE transactions 
        SET type = 'failed_deposit', description = ? 
        WHERE id = ?
      `).run([`Payment ${payment_status}`, order_id]);

      console.log(`❌ Payment ${payment_status} for transaction ${order_id}`);
    } else {
      console.log(`⏳ Payment status update: ${payment_status} for transaction ${order_id}`);
    }

    res.status(200).json({ success: true });

  } catch (error) {
    console.error('❌ Webhook error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Verify payment directly with NOWPayments API (fallback when webhook fails)
router.post('/verify/:transactionId', requireAuth, async (req, res) => {
  const API_KEY = process.env.NOWPAYMENTS_API_KEY;

  if (!API_KEY) {
    return res.status(500).json({ error: 'Payment system not configured' });
  }

  try {
    const { transactionId } = req.params;

    // Get the transaction
    const transaction = await prepare(`
      SELECT * FROM transactions 
      WHERE id = ? AND user_id = ?
    `).get([transactionId, req.session.userId]);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // If already credited, just return success
    if (transaction.type === 'deposit') {
      const user = await prepare('SELECT balance FROM users WHERE id = ?').get([req.session.userId]);
      return res.json({
        success: true,
        status: 'completed',
        message: 'Payment already credited',
        balance: parseFloat(user.balance)
      });
    }

    // If it failed, return that
    if (transaction.type === 'failed_deposit') {
      return res.json({
        success: false,
        status: 'failed',
        message: 'Payment failed or expired'
      });
    }

    // It's still pending — check with NOWPayments API
    // List payments filtered by our order_id
    const paymentsResponse = await axios.get(`${NOWPAYMENTS_API}/payment/`, {
      params: {
        limit: 10,
        page: 0,
        sortBy: 'created_at',
        orderBy: 'desc'
      },
      headers: { 'x-api-key': API_KEY }
    });

    const payments = paymentsResponse.data?.data || [];

    // Find payment matching our order_id
    const matchingPayment = payments.find(p => p.order_id === transactionId);

    if (!matchingPayment) {
      // Try fetching by invoice - check if any payment has this order
      return res.json({
        success: false,
        status: 'pending',
        message: 'Payment not yet detected. Please wait for blockchain confirmation.'
      });
    }

    console.log(`🔍 Found payment for transaction ${transactionId}:`, {
      payment_id: matchingPayment.payment_id,
      status: matchingPayment.payment_status,
      amount: matchingPayment.price_amount
    });

    if (matchingPayment.payment_status === 'finished' || matchingPayment.payment_status === 'confirmed') {
      // Payment is complete! Credit the user
      const amountToAdd = parseFloat(matchingPayment.price_amount);

      await prepare(`
        UPDATE users 
        SET balance = balance + ? 
        WHERE id = ?
      `).run([amountToAdd, transaction.user_id]);

      await prepare(`
        UPDATE transactions 
        SET type = 'deposit', description = ? 
        WHERE id = ?
      `).run([`Crypto payment verified - $${matchingPayment.price_amount} (NP #${matchingPayment.payment_id})`, transactionId]);

      const user = await prepare('SELECT balance, username FROM users WHERE id = ?').get([req.session.userId]);

      console.log(`✅ Payment verified and credited for user ${transaction.user_id}: +$${amountToAdd}`);

      // Log to Discord
      logDeposit({
        username: user?.username || `user#${transaction.user_id}`,
        amount: amountToAdd,
        currency: matchingPayment.pay_currency || 'crypto',
        paymentId: matchingPayment.payment_id,
      });

      return res.json({
        success: true,
        status: 'completed',
        message: `Payment confirmed! $${amountToAdd.toFixed(2)} has been added to your balance.`,
        balance: parseFloat(user.balance)
      });

    } else if (matchingPayment.payment_status === 'failed' || matchingPayment.payment_status === 'expired' || matchingPayment.payment_status === 'refunded') {
      await prepare(`
        UPDATE transactions 
        SET type = 'failed_deposit', description = ? 
        WHERE id = ?
      `).run([`Payment ${matchingPayment.payment_status}`, transactionId]);

      return res.json({
        success: false,
        status: 'failed',
        message: `Payment ${matchingPayment.payment_status}`
      });
    }

    // Still waiting
    return res.json({
      success: false,
      status: matchingPayment.payment_status || 'waiting',
      message: `Payment status: ${matchingPayment.payment_status}. Please wait for blockchain confirmation.`
    });

  } catch (error) {
    console.error('Payment verification error:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to verify payment' });
  }
});

// Get payment status
router.get('/status/:transactionId', requireAuth, async (req, res) => {
  try {
    const { transactionId } = req.params;

    const transaction = await prepare(`
      SELECT * FROM transactions 
      WHERE id = ? AND user_id = ?
    `).get([transactionId, req.session.userId]);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    res.json({
      transaction_id: transaction.id,
      amount: transaction.amount,
      type: transaction.type,
      description: transaction.description,
      created_at: transaction.created_at
    });

  } catch (error) {
    console.error('Failed to get payment status:', error);
    res.status(500).json({ error: 'Failed to get payment status' });
  }
});

// List all pending transactions for the current user (for verification UI)
router.get('/pending', requireAuth, async (req, res) => {
  try {
    const transactions = await prepare(`
      SELECT * FROM transactions 
      WHERE user_id = ? AND type = 'pending_deposit'
      ORDER BY created_at DESC
    `).all([req.session.userId]);

    res.json(transactions);
  } catch (error) {
    console.error('Failed to get pending transactions:', error);
    res.status(500).json({ error: 'Failed to get pending transactions' });
  }
});

// Clear all pending deposits (mark as cancelled)
router.post('/clear-pending', requireAuth, async (req, res) => {
  try {
    await prepare(`
      UPDATE transactions 
      SET type = 'cancelled_deposit', description = 'Cleared by user'
      WHERE user_id = ? AND type = 'pending_deposit'
    `).run([req.session.userId]);

    res.json({ success: true, message: 'Pending payments cleared' });
  } catch (error) {
    console.error('Failed to clear pending transactions:', error);
    res.status(500).json({ error: 'Failed to clear pending transactions' });
  }
});

export default router;
