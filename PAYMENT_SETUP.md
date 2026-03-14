# NOWPayments Crypto Payment Integration

## Setup Instructions

### 1. Create NOWPayments Account

1. Go to https://nowpayments.io/
2. Sign up for an account
3. Complete KYC verification (if required)
4. Go to Settings → API Keys

### 2. Get Your API Credentials

You'll need two things:
- **API Key**: Found in Settings → API Keys
- **IPN Secret**: Found in Settings → IPN (Instant Payment Notifications)

### 3. Configure Environment Variables

Add these to your `.env` file:

```env
# NOWPayments Configuration
NOWPAYMENTS_API_KEY=your_api_key_here
NOWPAYMENTS_IPN_SECRET=your_ipn_secret_here
```

### 4. Set Up IPN Callback URL

In your NOWPayments dashboard:
1. Go to Settings → IPN
2. Set IPN Callback URL to: `https://yourdomain.com/api/payment/webhook`
   - For local testing: `http://localhost:3001/api/payment/webhook`
   - You may need to use ngrok for local testing: `https://your-ngrok-url.ngrok.io/api/payment/webhook`

### 5. Test with Sandbox (Optional)

NOWPayments provides a sandbox environment:
- Sandbox API: `https://api-sandbox.nowpayments.io/v1`
- Use sandbox API key for testing
- Switch to production API when ready

## How It Works

### Payment Flow

1. **User clicks "Add Funds (Crypto)"**
   - Opens crypto payment modal
   - Selects amount and cryptocurrency

2. **Invoice Creation**
   - Frontend calls `/api/payment/create-invoice`
   - Backend creates invoice with NOWPayments
   - Returns invoice URL

3. **User Pays**
   - User is redirected to NOWPayments payment page
   - Completes payment with their crypto wallet
   - Can pay with BTC, ETH, LTC, USDT, etc.

4. **Payment Confirmation**
   - NOWPayments sends webhook to `/api/payment/webhook`
   - Backend verifies payment
   - Updates user balance automatically

5. **Balance Updated**
   - User sees updated balance in their account
   - Transaction recorded in database

## Supported Cryptocurrencies

The integration supports all NOWPayments currencies including:
- Bitcoin (BTC)
- Ethereum (ETH)
- Litecoin (LTC)
- Tether (USDT)
- USD Coin (USDC)
- Binance Coin (BNB)
- Tron (TRX)
- Dogecoin (DOGE)
- And 150+ more

## Security Features

✓ **IPN Signature Verification** - Validates webhook authenticity
✓ **Session-based Authentication** - Only authenticated users can create payments
✓ **Transaction Tracking** - All payments logged in database
✓ **Automatic Balance Updates** - No manual intervention needed

## Testing Locally

### Using ngrok for Webhook Testing

1. Install ngrok: https://ngrok.com/download
2. Start your backend server: `cd server && npm run dev`
3. In another terminal, run: `ngrok http 3001`
4. Copy the https URL (e.g., `https://abc123.ngrok.io`)
5. Update NOWPayments IPN URL to: `https://abc123.ngrok.io/api/payment/webhook`
6. Test payments - webhooks will now reach your local server

### Test Payment Flow

1. Start both servers (backend and frontend)
2. Login to your account
3. Go to Account page
4. Click "Add Funds (Crypto)"
5. Enter amount (min $5)
6. Select cryptocurrency
7. Click "Pay"
8. Complete payment on NOWPayments page
9. Wait for confirmation (usually 1-3 confirmations)
10. Balance updates automatically

## Production Deployment

Before going live:

1. ✓ Switch to production API key
2. ✓ Set production IPN callback URL
3. ✓ Enable IPN signature verification
4. ✓ Test with small amounts first
5. ✓ Monitor webhook logs
6. ✓ Set up error notifications

## API Endpoints

### Frontend API
- `GET /api/payment/currencies` - Get available cryptocurrencies
- `GET /api/payment/min-amount/:currency` - Get minimum payment amount
- `POST /api/payment/create-invoice` - Create payment invoice
- `GET /api/payment/status/:transactionId` - Check payment status

### Webhook
- `POST /api/payment/webhook` - Receives payment notifications from NOWPayments

## Troubleshooting

**Webhook not receiving notifications?**
- Check IPN URL is correct in NOWPayments dashboard
- Verify server is publicly accessible
- Check firewall settings
- Review webhook logs in NOWPayments dashboard

**Payment not updating balance?**
- Check webhook logs in server console
- Verify transaction ID matches
- Check database transactions table
- Ensure payment status is 'finished' or 'confirmed'

**Minimum amount errors?**
- Each cryptocurrency has different minimums
- Check with `/api/payment/min-amount/:currency`
- Usually around $1-5 depending on crypto

## Support

- NOWPayments Docs: https://documenter.getpostman.com/view/7907941/2s93JusNJt
- NOWPayments Support: support@nowpayments.io
- API Status: https://status.nowpayments.io/
