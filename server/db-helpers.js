import { pool } from './database.js';

// Convert ? placeholders to $1, $2, ... for PostgreSQL
function toPostgres(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

// Async helpers that match the old synchronous API shape
// All methods now return Promises — routes must be async

export function prepare(sql) {
  const pgSql = toPostgres(sql);
  return {
    get: async (params = []) => {
      const { rows } = await pool.query(pgSql, params);
      return rows[0] || undefined;
    },
    all: async (params = []) => {
      const { rows } = await pool.query(pgSql, params);
      return rows;
    },
    run: async (params = []) => {
      const result = await pool.query(pgSql, params);
      return { changes: result.rowCount, rowCount: result.rowCount };
    },
  };
}

export async function run(sql, params = []) {
  await pool.query(toPostgres(sql), params);
}

export async function exec(sql) {
  await pool.query(sql);
}

export { pool };
