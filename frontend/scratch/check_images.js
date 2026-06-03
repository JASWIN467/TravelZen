require('dotenv').config();
const db = require('../backend/db');

async function check() {
    try {
        const res = await db.query("SELECT name, image FROM packages WHERE name IN ('Leh Ladakh Motorbike Trip', 'Vietnam Heritage Tour')");
        console.log(JSON.stringify(res.rows, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
check();
