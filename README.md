
# Aether - Premium AJ Service Platform

A fully functional booking platform with Discord OAuth2 authentication, real-time slot management, and payment processing.

## 🚀 Quick Start

### 1. Discord OAuth2 Setup

1. Go to [Discord Developer Portal](https://discord.com/developers/applications/1431144994131021844)
2. Navigate to **OAuth2** → **General**
3. Add this redirect URI:
   ```
   http://localhost:5173/auth/callback
   ```
4. Required scopes: `identify`, `email`
5. Save changes

### 2. Install Dependencies

**Frontend:**
```bash
npm install
```

**Backend:**
```bash
cd server
npm install
cd ..
```

### 3. Run the Application

**Terminal 1 - Backend API:**
```bash
cd server
npm run dev
```
Server runs on `http://localhost:3001`

**Terminal 2 - Frontend:**
```bash
npm run dev
```
App runs on `http://localhost:5173`

### 4. Access the Platform

Open `http://localhost:5173` and login with Discord!

## ✨ Features

- ✅ **Discord OAuth2 Authentication** - Real login with Discord
- ✅ **User Management** - Profile sync, balance tracking
- ✅ **Booking System** - Create bookings, automatic slot assignment
- ✅ **Slot Management** - 4 slots with real-time availability
- ✅ **Database Persistence** - SQLite with full transaction history
- ✅ **Payment Ready** - Placeholders for PayPal, ETH, BTC, LTC

## 📁 Project Structure

```
├── server/              # Backend API (Express.js)
│   ├── server.js       # Main server file
│   ├── database.js     # SQLite database setup
│   ├── routes/         # API endpoints
│   └── data/           # Database files (auto-created)
├── src/
│   ├── app/            # React application
│   ├── lib/api.ts      # API client
│   └── vite-env.d.ts   # TypeScript definitions
└── .env                # Environment variables (configured)
```

## 🔑 Environment Variables

Already configured in `.env`:
- Discord Client ID: `1431144994131021844`
- Discord Client Secret: `tspKYw_UHC2Z24LNEAiMJg-cLol6juB_`
- Redirect URI: `http://localhost:5173/auth/callback`
- API URL: `http://localhost:3001`

**⚠️ Never commit `.env` to version control!**

## 📡 API Endpoints

### Authentication
- `POST /api/auth/discord/callback` - OAuth callback
- `GET /api/auth/session` - Check session
- `POST /api/auth/logout` - Logout

### User
- `GET /api/user/profile` - Get profile
- `POST /api/user/balance/add` - Add funds
- `GET /api/user/stats` - Get statistics

### Bookings
- `GET /api/bookings` - List bookings
- `POST /api/bookings/create` - Create booking
- `POST /api/bookings/:id/complete` - Complete booking

### Slots
- `GET /api/slots` - Get all slots
- `GET /api/slots/:id` - Get slot details

## 🗄️ Database Schema

**Users:** Discord ID, username, avatar, email, balance  
**Bookings:** User, slot, hours, cost, status, timestamps  
**Slots:** ID (1-4), occupancy, current booking/user  
**Transactions:** User, amount, type, description

## 🛠️ Troubleshooting

**"Authentication failed"**
- Verify redirect URI in Discord Developer Portal
- Check both servers are running

**"Cannot connect to API"**
- Ensure backend is running on port 3001
- Check CORS settings

**"Insufficient balance"**
- New users start with $50.00
- Use "Add Funds" in Account page

**Database reset**
- Delete `server/data/aether.db` to reset all data

## 🚢 Production Deployment

1. Update `.env` with production URLs
2. Add production redirect URI to Discord app
3. Change `SESSION_SECRET` to secure random string
4. Use PostgreSQL instead of SQLite
5. Enable HTTPS
6. Configure CORS for production domain

## 📄 License

Original Figma design: https://www.figma.com/design/73qOyohh4Zc8mGMcEimyfH/Aether-Website-Design

Uses shadcn/ui (MIT) and Unsplash photos.