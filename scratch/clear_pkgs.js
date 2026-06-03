require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function clearPackages() {
    try {
        await pool.query('DELETE FROM packages');
        console.log('✅ All packages deleted. Restart the server to re-seed.');
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await pool.end();
    }
}

clearPackages();
