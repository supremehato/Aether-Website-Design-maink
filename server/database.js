import pg from 'pg';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

export async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      discord_id TEXT UNIQUE NOT NULL,
      username TEXT NOT NULL,
      discriminator TEXT,
      avatar TEXT,
      email TEXT,
      balance NUMERIC(10,2) DEFAULT 0,
      script_key TEXT,
      luarmor_user_key TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      slot_id INTEGER NOT NULL,
      hours NUMERIC(10,2) NOT NULL,
      cost NUMERIC(10,2) NOT NULL,
      status TEXT DEFAULT 'active',
      start_time TIMESTAMPTZ DEFAULT NOW(),
      end_time TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS slots (
      id INTEGER PRIMARY KEY,
      is_occupied INTEGER DEFAULT 0,
      current_booking_id TEXT REFERENCES bookings(id),
      current_user_id INTEGER REFERENCES users(id),
      time_remaining TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      amount NUMERIC(10,2) NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  const { rows } = await pool.query('SELECT COUNT(*) as count FROM slots');
  if (parseInt(rows[0].count) === 0) {
    for (let i = 1; i <= 4; i++) {
      await pool.query(
        'INSERT INTO slots (id, is_occupied, current_booking_id, current_user_id) VALUES ($1, 0, NULL, NULL) ON CONFLICT DO NOTHING',
        [i]
      );
    }
    console.log('✅ Initialized 4 slots');
  }

  // Migration: drop the old CHECK constraint that limited slots to 1-4
  try {
    const constraints = await pool.query(`
      SELECT con.conname 
      FROM pg_constraint con 
      JOIN pg_class rel ON rel.oid = con.conrelid 
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      WHERE rel.relname = 'slots' AND con.contype = 'c' AND nsp.nspname = 'public'
    `);
    if (constraints.rows.length > 0) {
      for (const row of constraints.rows) {
        await pool.query(`ALTER TABLE slots DROP CONSTRAINT IF EXISTS "${row.conname}"`);
        console.log(`✅ Dropped slot constraint: ${row.conname}`);
      }
    } else {
      console.log('ℹ️ No CHECK constraints found on slots table (already clean)');
    }
  } catch (e) {
    console.error('⚠️ Failed to drop slot constraints:', e.message);
    // Try brute-force common constraint names as fallback
    try {
      await pool.query(`ALTER TABLE slots DROP CONSTRAINT IF EXISTS "slots_id_check"`);
      console.log('✅ Dropped slots_id_check via fallback');
    } catch (e2) {
      console.error('⚠️ Fallback constraint drop also failed:', e2.message);
    }
  }

  console.log('Database initialized successfully');
}

export default pool;
