require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function removeMockBookings() {
    try {
        const res = await pool.query("DELETE FROM bookings WHERE name LIKE 'Test User%'");
        console.log(`✅ Removed ${res.rowCount} mock bookings.`);
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

removeMockBookings();
