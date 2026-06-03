// ── User model (PostgreSQL) ──────────────────────────────────────────────────
// Table schema (run once in your DB):
//
// CREATE TABLE users (
//   id         SERIAL PRIMARY KEY,
//   name       VARCHAR(100) NOT NULL,
//   email      VARCHAR(255) UNIQUE NOT NULL,
//   password   TEXT NOT NULL,
//   role       VARCHAR(20) DEFAULT 'user',
//   phone      VARCHAR(20),
//   created_at TIMESTAMPTZ DEFAULT NOW(),
//   updated_at TIMESTAMPTZ DEFAULT NOW()
// );
//
// Wishlist is handled via a join table:
// CREATE TABLE wishlists (
//   user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
//   package_id INTEGER REFERENCES packages(id) ON DELETE CASCADE,
//   PRIMARY KEY (user_id, package_id)
// );

// This file is intentionally left as a schema reference.
// All DB queries are done via the `db` pool imported from ../db.js
// No ORM — raw SQL with pg pool.

module.exports = {}; // placeholder — queries live in routes/auth.js & routes/wishlist.js
