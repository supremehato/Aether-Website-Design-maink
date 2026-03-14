import express from 'express';
import cors from 'cors';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDatabase, pool } from './database.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/user.js';
import bookingRoutes from './routes/booking.js';
import slotRoutes from './routes/slot.js';
import paymentRoutes from './routes/payment.js';
import adminRoutes from './routes/admin.js';
import { compensatePausedTime } from './jobs/pauseCompensation.js';
import { existsSync } from 'fs';

const PgSession = connectPgSimple(session);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3001;

await initDatabase();

// CORS - allow both dev and production origins
const allowedOrigins = [
  'https://aetherfinder.store',
  'http://localhost:3001',
  `http://localhost:${PORT}`
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all origins for now
    }
  },
  credentials: true
}));

app.use(express.json());

app.use(session({
  store: new PgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: true,
  }),
  secret: process.env.SESSION_SECRET || 'aether-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 30 * 24 * 60 * 60 * 1000
  }
}));

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Aether API is running' });
});

// Serve static frontend files in production
const distPath = join(__dirname, '..', 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath));

  // Handle client-side routing - send all non-API requests to index.html
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(join(distPath, 'index.html'));
    }
  });
  console.log('📦 Serving frontend from /dist');
} else {
  console.log('⚠️  Frontend not built yet. Run "npm run build" in the root directory.');
}

// Schedule pause compensation job (runs every 5 minutes)
setInterval(async () => {
  try {
    await compensatePausedTime();
  } catch (error) {
    console.error('Pause compensation job error:', error);
  }
}, 300000); // 5 minutes in milliseconds

app.listen(PORT, () => {
  console.log(`🚀 Aether API server running on http://localhost:${PORT}`);
  console.log('⏰ Pause compensation job scheduled to run every 5 minutes');
});
