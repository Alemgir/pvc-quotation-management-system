// db.js — PostgreSQL version (Supabase compatible)
const { Pool } = require('pg');
require('dotenv').config();

// Support both DATABASE_URL and separate variables
const poolConfig = process.env.DATABASE_URL
  ? {
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  }
  : {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE || 'postgres',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  };

const pool = new Pool({
  ...poolConfig,
  max: Number(process.env.DB_POOL_MAX) || 10,
  idleTimeoutMillis: Number(process.env.DB_POOL_IDLE) || 30000,
  connectionTimeoutMillis: Number(process.env.DB_CONNECTION_TIMEOUT) || 15000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL pool error]', err?.message || err);
});

pool.on('connect', () => {
  console.log('[PostgreSQL] connected to', process.env.DB_HOST || 'database');
});

/**
 * Get the pool instance
 * @returns {Pool}
 */
function getPool() {
  return pool;
}

/**
 * Execute a query
 * @param {string} text - SQL query
 * @param {Array} params - Query parameters
 * @returns {Promise}
 */
async function query(text, params) {
  return pool.query(text, params);
}

async function closePool() {
  await pool.end();
  console.log('[PostgreSQL] pool closed');
}

process.on('SIGINT', async () => { await closePool(); process.exit(0); });
process.on('SIGTERM', async () => { await closePool(); process.exit(0); });

module.exports = { pool, getPool, query };
