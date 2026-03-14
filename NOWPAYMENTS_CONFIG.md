# NOWPayments Configuration

## Your Credentials

**API Key:** `ADA61Q5-VABMKDT-G0MEF4T-Z5016KN`  
**Public API Key:** `a75eaa81-ad65-45e-89ae-fbd5b62f6865`  
**IPN Secret:** `1PzVz8lm0ccCURJfEuCEcvpXj6nikA8A`

## Supported Cryptocurrencies

Your account is configured to accept:
- **Bitcoin (BTC)**
- **Litecoin (LTC)**
- **Ethereum (ETH)**

## Setup Steps

### 1. Environment Variables

Your `.env` file should have:
```env
NOWPAYMENTS_API_KEY=ADA61Q5-VABMKDT-G0MEF4T-Z5016KN
NOWPAYMENTS_IPN_SECRET=1PzVz8lm0ccCURJfEuCEcvpXj6nikA8A
```

### 2. Configure IPN Callback URL

Login to your NOWPayments dashboard:
1. Go to https://nowpayments.io/
2. Navigate to **Settings** → **IPN**
3. Set **IPN Callback URL** to:
   - **Production:** `https://yourdomain.com/api/payment/webhook`
   - **Local Testing:** `https://your-ngrok-url.ngrok.io/api/payment/webhook`

### 3. Test Payment Flow

1. Start your servers:
   ```bash
   # Terminal 1 - Backend
   cd server
   npm run dev

   # Terminal 2 - Frontend
   npm run dev
   ```

2. Login to your account
3. Go to Account page
4. Click "Add Funds (Crypto)"
5. Select amount and cryptocurrency (BTC, LTC, or ETH)
6. Complete payment on NOWPayments page
7. Wait for confirmation
8. Balance updates automatically

## For Local Testing

Since webhooks need a public URL, use ngrok:

```bash
# Install ngrok from https://ngrok.com/download

# In a new terminal, run:
ngrok http 3001

# Copy the https URL (e.g., https://abc123.ngrok.io)
# Update NOWPayments IPN URL to: https://abc123.ngrok.io/api/payment/webhook
```

## Payment Limits

- **Minimum:** $5 USD
- **Maximum:** $1000 USD per transaction

## How Payments Work

1. User selects amount and crypto (BTC/LTC/ETH)
2. System creates invoice with NOWPayments
3. User pays on NOWPayments secure page
4. NOWPayments sends webhook to your server
5. Server verifies payment and updates balance
6. User sees updated balance immediately

## Webhook Events

Your webhook endpoint (`/api/payment/webhook`) receives these statuses:
- `waiting` - Payment created, waiting for user to pay
- `confirming` - Payment received, waiting for blockchain confirmations
- `confirmed` - Payment confirmed (balance updated)
- `finished` - Payment fully processed (balance updated)
- `failed` - Payment failed
- `expired` - Payment expired (user didn't pay in time)

## Security

✓ IPN Secret validates webhook authenticity  
✓ Only authenticated users can create payments  
✓ All transactions logged in database  
✓ Automatic payment verification

## Troubleshooting

**Webhook not working?**
- Check IPN URL is correct in NOWPayments dashboard
- Verify ngrok is running (for local testing)
- Check server console for webhook logs

**Payment not updating balance?**
- Check webhook received (server logs)
- Verify payment status is 'confirmed' or 'finished'
- Check transactions table in database

**Need Help?**
- NOWPayments Support: support@nowpayments.io
- API Docs: https://documenter.getpostman.com/view/7907941/2s93JusNJt
