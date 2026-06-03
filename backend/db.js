// ── PostgreSQL Connection Pool ────────────────────────────────────────────────
// Requires the `pg` package:  npm install pg
//
// Set DATABASE_URL in your .env file, e.g.:
//   DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
//
// For a managed provider (Neon, Supabase, Render, etc.) just paste the
// connection string they give you.
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // ssl: { rejectUnauthorized: false }
});

pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
});

module.exports = pool;
