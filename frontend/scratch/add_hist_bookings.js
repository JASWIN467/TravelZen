require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function addMoreBookings() {
    try {
        console.log('🌱 Adding more historical bookings for a better graph...');
        
        const maldives = await pool.query("SELECT id, name, price FROM packages WHERE name = 'Maldives Paradise' LIMIT 1");
        const manali = await pool.query("SELECT id, name, price FROM packages WHERE name = 'Manali Snow Retreat' LIMIT 1");
        const user = await pool.query("SELECT id FROM users LIMIT 1");

        if (!maldives.rows[0] || !manali.rows[0] || !user.rows[0]) {
            return;
        }

        const userId = user.rows[0].id;

        // March Booking
        const marchDate = new Date();
        marchDate.setMonth(marchDate.getMonth() - 2);
        await pool.query(
            `INSERT INTO bookings (booking_ref, user_id, name, email, package_id, package_name, travelers, total_price, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [`TZ-HIST-001`, userId, 'Historical User 1', 'hist1@example.com', maldives.rows[0].id, maldives.rows[0].name, 1, maldives.rows[0].price, 'Confirmed', marchDate]
        );

        // April Booking
        const aprilDate = new Date();
        aprilDate.setMonth(aprilDate.getMonth() - 1);
        await pool.query(
            `INSERT INTO bookings (booking_ref, user_id, name, email, package_id, package_name, travelers, total_price, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [`TZ-HIST-002`, userId, 'Historical User 2', 'hist2@example.com', manali.rows[0].id, manali.rows[0].name, 2, manali.rows[0].price * 2, 'Confirmed', aprilDate]
        );

        console.log('✅ Added historical bookings. The graph will now show a line connecting March, April, and May.');
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

addMoreBookings();
