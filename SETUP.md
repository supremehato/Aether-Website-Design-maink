# Aether Platform - Full Setup Guide

## Discord OAuth2 Configuration

### 1. Configure Discord Application

Go to [Discord Developer Portal](https://discord.com/developers/applications)

1. Select your application (ID: 1431144994131021844)
2. Go to **OAuth2** section
3. Add the following **Redirect URIs**:
   - `http://localhost:5173/auth/callback` (for development)
   - Add your production URL when deploying (e.g., `https://yourdomain.com/auth/callback`)

4. **Required OAuth2 Scopes**:
   - `identify` - Get user's Discord username and ID
   - `email` - Get user's email address

5. Save changes

### 2. Install Dependencies

#### Frontend Dependencies
```bash
npm install
```

#### Backend Dependencies
```bash
cd server
npm install
cd ..
```

### 3. Environment Setup

The `.env` file has been created with your credentials:
- Discord Client ID: `1431144994131021844`
- Discord Client Secret: `tspKYw_UHC2Z24LNEAiMJg-cLol6juB_`
- Redirect URI: `http://localhost:5173/auth/callback`

**⚠️ IMPORTANT**: Never commit the `.env` file to version control!

### 4. Running the Application

You need to run **both** the frontend and backend servers:

#### Terminal 1 - Backend API Server
```bash
cd server
npm run dev
```
This starts the API server on `http://localhost:3001`

#### Terminal 2 - Frontend Development Server
```bash
npm run dev
```
This starts the Vite dev server on `http://localhost:5173`

### 5. Testing the Application

1. Open `http://localhost:5173` in your browser
2. Click "Login with Discord"
3. Authorize the application
4. You'll be redirected back and logged in
5. New users get $50.00 starting balance

## Features Now Fully Functional

✅ **Discord OAuth2 Authentication**
- Real Discord login
- User profile syncing
- Session management

✅ **User Account Management**
- Balance tracking
- Add funds functionality
- Profile information from Discord

✅ **Booking System**
- Create bookings with real slot assignment
- Automatic balance deduction
- Booking history tracking

✅ **Slot Management**
- Real-time slot availability
- 4 slots with occupancy tracking
- Automatic slot assignment on purchase

✅ **Database Persistence**
- SQLite database for data storage
- User accounts persist across sessions
- Booking and transaction history

## API Endpoints

### Authentication
- `POST /api/auth/discord/callback` - Discord OAuth callback
- `GET /api/auth/session` - Check current session
- `POST /api/auth/logout` - Logout user

### User
- `GET /api/user/profile` - Get user profile
- `POST /api/user/balance/add` - Add funds to balance
- `GET /api/user/stats` - Get user statistics

### Bookings
- `GET /api/bookings` - Get all user bookings
- `POST /api/bookings/create` - Create new booking
- `POST /api/bookings/:id/complete` - Complete booking

### Slots
- `GET /api/slots` - Get all slots status
- `GET /api/slots/:id` - Get specific slot details

## Database Schema

### Users Table
- Discord ID, username, discriminator, avatar
- Email, balance
- Created/updated timestamps

### Bookings Table
- User ID, slot ID, hours, cost
- Status (active/completed)
- Start/end times

### Slots Table
- ID (1-4), occupancy status
- Current booking and user references
- Time remaining

### Transactions Table
- User ID, amount, type (deposit/purchase)
- Description, timestamp

## Troubleshooting

### "Authentication failed"
- Check Discord application credentials in `.env`
- Verify redirect URI is added in Discord Developer Portal
- Ensure both servers are running

### "Cannot connect to API"
- Verify backend server is running on port 3001
- Check CORS settings in `server/server.js`

### "Insufficient balance"
- Use "Add Funds" feature in Account page
- New users start with $50.00

### Database issues
- Database file is created at `server/data/aether.db`
- Delete this file to reset all data

## Production Deployment

1. Update `.env` with production URLs
2. Add production redirect URI to Discord app
3. Change `SESSION_SECRET` to a secure random string
4. Consider using PostgreSQL instead of SQLite
5. Set up proper HTTPS
6. Configure CORS for production domain

## Payment Integration (Future)

The current system has placeholders for:
- PayPal
- Ethereum (ETH)
- Bitcoin (BTC)
- Litecoin (LTC)

To implement real payments, you'll need to:
1. Set up payment processor accounts
2. Add payment gateway SDKs
3. Implement webhook handlers
4. Add transaction verification
