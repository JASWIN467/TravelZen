// ── Package model (PostgreSQL) ───────────────────────────────────────────────
// Table schema (run once in your DB):
//
// CREATE TABLE packages (
//   id           SERIAL PRIMARY KEY,
//   name         VARCHAR(200) NOT NULL,
//   price        NUMERIC(12,2) NOT NULL,
//   duration     VARCHAR(50),
//   places       VARCHAR(255),
//   description  TEXT,
//   image        TEXT,
//   category     VARCHAR(50) DEFAULT 'adventure',
//   rating       NUMERIC(3,2) DEFAULT 0,
//   review_count INTEGER DEFAULT 0,
//   created_at   TIMESTAMPTZ DEFAULT NOW(),
//   updated_at   TIMESTAMPTZ DEFAULT NOW()
// );

// This file is intentionally left as a schema reference.
// All DB queries are done via the `db` pool imported from ../db.js

module.exports = {}; // placeholder — queries live in routes/packages.js
