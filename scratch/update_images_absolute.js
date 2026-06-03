require('dotenv').config();
const db = require('../backend/db');

async function update() {
    try {
        await db.query("UPDATE packages SET image = 'http://localhost:3000/images/leh.png' WHERE name = 'Leh Ladakh Motorbike Trip'");
        await db.query("UPDATE packages SET image = 'http://localhost:3000/images/vietnam.png' WHERE name = 'Vietnam Heritage Tour'");
        console.log("Database updated with absolute URLs successfully.");
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
update();
