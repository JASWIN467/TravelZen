// ── Booking model (PostgreSQL) ───────────────────────────────────────────────
// Table schema (run once in your DB):
//
// CREATE TABLE bookings (
//   id              SERIAL PRIMARY KEY,
//   booking_ref     VARCHAR(20) UNIQUE NOT NULL,
//   user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
//   name            VARCHAR(100),
//   email           VARCHAR(255) NOT NULL,
//   package_id      INTEGER REFERENCES packages(id) ON DELETE SET NULL,
//   package_name    VARCHAR(200),
//   date            DATE,
//   travelers       INTEGER DEFAULT 1,
//   total_price     NUMERIC(12,2),
//   status          VARCHAR(30) DEFAULT 'pending',
//   payment_id      TEXT,
//   payment_order_id TEXT,
//   coupon_applied  VARCHAR(50),
//   special_requests TEXT,
//   created_at      TIMESTAMPTZ DEFAULT NOW(),
//   updated_at      TIMESTAMPTZ DEFAULT NOW()
// );

// This file is intentionally left as a schema reference.
// All DB queries are done via the `db` pool imported from ../db.js

module.exports = {}; // placeholder — queries live in routes/bookings.js & routes/payment.js
