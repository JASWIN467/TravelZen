require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function addTwoBookings() {
    try {
        console.log('🌱 Adding two realistic bookings...');
        
        // 1. Get package IDs
        const maldives = await pool.query("SELECT id, name, price FROM packages WHERE name = 'Maldives Paradise' LIMIT 1");
        const manali = await pool.query("SELECT id, name, price FROM packages WHERE name = 'Manali Snow Retreat' LIMIT 1");
        const user = await pool.query("SELECT id FROM users LIMIT 1");

        if (!maldives.rows[0] || !manali.rows[0] || !user.rows[0]) {
            console.error('❌ Required packages or users not found.');
            return;
        }

        const userId = user.rows[0].id;

        // Booking 1: Confirmed Maldives
        const pkg1 = maldives.rows[0];
        const travelers1 = 2;
        await pool.query(
            `INSERT INTO bookings (booking_ref, user_id, name, email, package_id, package_name, travelers, total_price, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
            [`TZ-REAL-001`, userId, 'Aarav Sharma', 'aarav@example.com', pkg1.id, pkg1.name, travelers1, pkg1.price * travelers1, 'Confirmed']
        );

        // Booking 2: Cancelled Manali
        const pkg2 = manali.rows[0];
        const travelers2 = 4;
        await pool.query(
            `INSERT INTO bookings (booking_ref, user_id, name, email, package_id, package_name, travelers, total_price, status, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW() - INTERVAL '2 days')`,
            [`TZ-REAL-002`, userId, 'Priya Nair', 'priya@example.com', pkg2.id, pkg2.name, travelers2, pkg2.price * travelers2, 'Cancelled']
        );

        console.log('✅ Added two realistic bookings successfully.');
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

addTwoBookings();
