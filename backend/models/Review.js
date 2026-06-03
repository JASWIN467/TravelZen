// ── Review model (PostgreSQL) ────────────────────────────────────────────────
// Table schema (run once in your DB):
//
// CREATE TABLE reviews (
//   id          SERIAL PRIMARY KEY,
//   user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
//   package_id  INTEGER REFERENCES packages(id) ON DELETE CASCADE,
//   user_name   VARCHAR(100),
//   rating      SMALLINT CHECK (rating BETWEEN 1 AND 5),
//   comment     TEXT,
//   created_at  TIMESTAMPTZ DEFAULT NOW(),
//   UNIQUE(user_id, package_id)
// );

// This file is intentionally left as a schema reference.
// All DB queries are done via the `db` pool imported from ../db.js

module.exports = {}; // placeholder — queries live in routes/packages.js
