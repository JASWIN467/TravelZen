require('dotenv').config();
const db = require('../backend/db');

async function seed() {
    try {
        console.log('🌱 Seeding sample bookings for Admin Panel...');

        // 1. Get users and packages
        const { rows: users } = await db.query('SELECT id, name, email FROM users');
        const { rows: pkgs } = await db.query('SELECT id, name, price FROM packages');

        if (users.length === 0 || pkgs.length === 0) {
            console.error('❌ Need users and packages to seed bookings. Run server.js first.');
            process.exit(1);
        }

        // 2. Clear existing bookings if any (optional, but good for a fresh start)
        // await db.query('DELETE FROM bookings');

        // 3. Create some bookings over the last 6 months
        const statuses = ['Confirmed', 'Confirmed', 'Confirmed', 'Cancelled'];
        const travelersOptions = [1, 2, 3, 4];
        
        const bookingsToCreate = 25;
        for (let i = 0; i < bookingsToCreate; i++) {
            const user = users[Math.floor(Math.random() * users.length)];
            const pkg = pkgs[Math.floor(Math.random() * pkgs.length)];
            const status = statuses[Math.floor(Math.random() * statuses.length)];
            const travelers = travelersOptions[Math.floor(Math.random() * travelersOptions.length)];
            const totalPrice = (Number(pkg.price) * travelers) + 4000;
            
            // Random date within last 6 months
            const date = new Date();
            date.setMonth(date.getMonth() - Math.floor(Math.random() * 6));
            date.setDate(Math.floor(Math.random() * 28) + 1);

            const bookingRef = 'TZ-' + Math.random().toString(36).substring(2, 8).toUpperCase();

            await db.query(
                `INSERT INTO bookings 
                    (user_id, name, email, package_id, package_name, travelers, total_price, status, booking_ref, created_at, date)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
                [user.id, user.name, user.email, pkg.id, pkg.name, travelers, totalPrice, status, bookingRef, date, date]
            );
        }

        console.log(`✅ Successfully seeded ${bookingsToCreate} bookings!`);
        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err.message);
        process.exit(1);
    }
}

seed();
