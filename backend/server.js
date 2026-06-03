require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');
const path    = require('path');
const bcrypt  = require('bcryptjs');

const db = require('./db');   // PostgreSQL pool

const { authLimiter, generalLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');

const authRoutes     = require('./routes/auth');
const packageRoutes  = require('./routes/packages');
const bookingRoutes  = require('./routes/bookings');
const paymentRoutes  = require('./routes/payment');
const wishlistRoutes = require('./routes/wishlist');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Security Middleware ──────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'http://localhost:5500', 'http://127.0.0.1:5500'],
    credentials: true,
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ─── Static Files ─────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, '../public')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',     authLimiter,    authRoutes);
app.use('/api/packages', generalLimiter, packageRoutes);
app.use('/api/bookings', generalLimiter, bookingRoutes);
app.use('/api/payment',  generalLimiter, paymentRoutes);
app.use('/api/wishlist', generalLimiter, wishlistRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.use(errorHandler);

// ─── PostgreSQL Schema Bootstrap ─────────────────────────────────────────────
// Creates tables if they don't exist yet, then seeds default data.
async function bootstrap() {
    // ── Create Tables ──────────────────────────────────────────────────────
    await db.query(`
        CREATE TABLE IF NOT EXISTS users (
            id         SERIAL PRIMARY KEY,
            name       VARCHAR(100) NOT NULL,
            email      VARCHAR(255) UNIQUE NOT NULL,
            password   TEXT NOT NULL,
            role       VARCHAR(20) DEFAULT 'user',
            phone      VARCHAR(20),
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS packages (
            id           SERIAL PRIMARY KEY,
            name         VARCHAR(200) NOT NULL,
            price        NUMERIC(12,2) NOT NULL,
            pricing_info VARCHAR(255),
            duration     VARCHAR(50),
            places       VARCHAR(255),
            description  TEXT,
            image        TEXT,
            category     VARCHAR(50) DEFAULT 'adventure',
            rating       NUMERIC(3,2) DEFAULT 0,
            review_count INTEGER DEFAULT 0,
            created_at   TIMESTAMPTZ DEFAULT NOW(),
            updated_at   TIMESTAMPTZ DEFAULT NOW()
        );
    `);

    // Add pricing_info column if it doesn't exist (migration for existing tables)
    await db.query(`
        DO $$ 
        BEGIN 
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='packages' AND column_name='pricing_info') THEN
                ALTER TABLE packages ADD COLUMN pricing_info VARCHAR(255);
            END IF;
        END $$;
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS bookings (
            id              SERIAL PRIMARY KEY,
            booking_ref     VARCHAR(20) UNIQUE NOT NULL,
            user_id         INTEGER REFERENCES users(id) ON DELETE CASCADE,
            name            VARCHAR(100),
            email           VARCHAR(255) NOT NULL,
            package_id      INTEGER REFERENCES packages(id) ON DELETE SET NULL,
            package_name    VARCHAR(200),
            date            DATE,
            travelers       INTEGER DEFAULT 1,
            total_price     NUMERIC(12,2),
            status          VARCHAR(30) DEFAULT 'pending',
            payment_id      TEXT,
            payment_order_id TEXT,
            coupon_applied  VARCHAR(50),
            special_requests TEXT,
            created_at      TIMESTAMPTZ DEFAULT NOW(),
            updated_at      TIMESTAMPTZ DEFAULT NOW()
        );
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS reviews (
            id          SERIAL PRIMARY KEY,
            user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
            package_id  INTEGER REFERENCES packages(id) ON DELETE CASCADE,
            user_name   VARCHAR(100),
            rating      SMALLINT CHECK (rating BETWEEN 1 AND 5),
            comment     TEXT,
            created_at  TIMESTAMPTZ DEFAULT NOW(),
            UNIQUE(user_id, package_id)
        );
    `);

    await db.query(`
        CREATE TABLE IF NOT EXISTS wishlists (
            user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
            package_id INTEGER REFERENCES packages(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, package_id)
        );
    `);

    // ── Seed Default Packages ──────────────────────────────────────────────
    const { rows: existing } = await db.query('SELECT id FROM packages LIMIT 1');
    if (existing.length === 0) {
        const defaults = [
            // Beach
            ['Goa Beach Escape',      18500,  'Starting From • Per Person • Flights Excluded', '4 Days', 'Baga, Calangute, Old Goa', 'Enjoy the vibrant nightlife, sunny beaches, and Portuguese architecture of Goa.', 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?q=80&w=1000', 'beach'],
            ['Maldives Paradise',     65000,  'Starting From • Per Person • Flights Included', '5 Days', 'Male, Maafushi', 'Experience crystal clear waters and white sandy beaches in a tropical paradise.', 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?q=80&w=1000', 'beach'],
            ['Mauritius Island Dream', 72000,  'Starting From • Per Person • Flights Included', '6 Days', 'Port Louis, Le Morne', 'Explore volcanic mountains, turquoise lagoons, and luxury resorts in Mauritius.', 'https://images.unsplash.com/photo-1589330273594-fade1ee91647?q=80&w=1000', 'beach'],

            // Mountain
            ['Swiss Alps Adventure', 185000,  'Starting From • Per Person • Flights Included', '8 Days', 'Zurich, Lucerne, Interlaken', 'Experience breathtaking alpine landscapes and charming mountain villages in premium luxury.', 'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?q=80&w=1000', 'mountain'],
            ['Leh Ladakh Motorbike Trip', 42000, 'Starting From • Per Person • Flights Excluded', '7 Days', 'Leh, Nubra, Pangong', 'The ultimate road trip through high mountain passes and crystal blue lakes.', 'https://images.unsplash.com/photo-1581791534721-e599343f4b52?auto=format&fit=crop&w=800', 'mountain'],
            ['Manali Snow Retreat', 15000,  'Starting From • Per Person • Flights Excluded', '4 Days', 'Manali, Rohtang, Solang', 'A cozy winter getaway to the snow-capped mountains of Himachal Pradesh.', 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?q=80&w=1000', 'mountain'],

            // City
            ['Paris Romance & Versailles', 215000, 'Starting From • Per Couple • Flights Excluded', '7 Days', 'Paris, Versailles, Giverny', 'Indulge in a romantic journey through the city of lights with private museum tours.', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=1000', 'city'],
            ['Tokyo Neon Nights', 125000, 'Starting From • Per Person • Flights Included', '6 Days', 'Shinjuku, Shibuya, Harajuku', 'Immerse yourself in the futuristic technology and vibrant nightlife of Tokyo.', 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?q=80&w=1000', 'city'],
            ['New York City Skyline', 165000, 'Starting From • Per Person • Flights Excluded', '5 Days', 'Manhattan, Brooklyn', 'The ultimate urban experience in the city that never sleeps.', 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?q=80&w=1000', 'city'],

            // Cultural
            ['Vietnam Heritage Tour', 52000,  'Starting From • Per Person • Flights Included', '7 Days', 'Hanoi, Ha Long Bay, Hoi An', 'Discover the ancient heritage, limestone karsts, and rich street food culture of Vietnam.', 'https://images.unsplash.com/photo-1528127269322-539953a35b08?auto=format&fit=crop&w=800', 'cultural'],
            ['Kyoto Luxury Traditions', 145000, 'Starting From • Per Person • Flights Included', '7 Days', 'Kyoto, Osaka, Nara', 'Stay in traditional Ryokans and experience the ultimate Zen in Japan\'s cultural heart.', 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1000', 'cultural'],
            ['Rajasthan Royal Heritage', 35000,  'Starting From • Per Person • Flights Excluded', '6 Days', 'Jaipur, Jodhpur, Udaipur', 'Explore the majestic forts and palaces of India\'s most colorful state.', 'https://images.unsplash.com/photo-1599661046289-e31897846e41?q=80&w=1000', 'cultural'],

            // Luxury
            ['Bora Bora Overwater Bliss', 420000, 'Starting From • Per Couple • All Inclusive', '7 Days', 'Bora Bora, Tahiti', 'The pinnacle of luxury in a private overwater villa surrounded by turquoise lagoons.', 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=1000', 'luxury'],
            ['Dubai Desert Luxury', 85000, 'Starting From • Per Person • Flights Included', '5 Days', 'Downtown Dubai, Palm Jumeirah', 'Experience world-class shopping, desert safaris, and 7-star hospitality.', 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?q=80&w=1000', 'luxury'],
            ['Santorini Sunset Villa', 185000, 'Starting From • Per Couple • Flights Excluded', '6 Days', 'Oia, Fira, Imerovigli', 'Private infinity pools and breathtaking caldera views in the heart of the Cyclades.', 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?q=80&w=1000', 'luxury'],

            // Adventure
            ['Kerala Backwaters Retreat', 24900, 'Starting From • Per Couple • Flights Excluded', '5 Days', 'Alleppey, Munnar, Kochi', 'Relax in luxury houseboats and explore the lush tea gardens of God\'s Own Country.', 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?q=80&w=1000', 'adventure'],
            ['Bali Tropical Paradise', 58500,  'Starting From • Per Person • Flights Excluded', '6 Days', 'Ubud, Kuta, Seminyak', 'A spiritual journey through rice terraces, volcanic mountains, and pristine surfing beaches.', 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?q=80&w=1000', 'adventure'],
            ['Iceland Glacier Trek', 210000, 'Starting From • Per Person • Flights Included', '7 Days', 'Reykjavik, Vik, Jökulsárlón', 'Witness the Northern Lights and hike across massive ice glaciers.', 'https://images.unsplash.com/photo-1504109586057-7a2ae83d1338?q=80&w=1000', 'adventure'],
            ['African Serengeti Safari', 315000, 'Starting From • Per Person • All Inclusive', '8 Days', 'Arusha, Serengeti, Ngorongoro', 'Experience the Great Migration and see the Big Five in their natural habitat.', 'https://images.unsplash.com/photo-1516426122078-c23e76319801?q=80&w=1000', 'adventure'],
        ];

        for (const [name, price, pricing_info, duration, places, description, image, category] of defaults) {
            await db.query(
                `INSERT INTO packages (name, price, pricing_info, duration, places, description, image, category)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [name, price, pricing_info, duration, places, description, image, category]
            );
        }
        console.log('🌱 Seeded 19 default packages.');
    } else {
        const { rows: [{ count }] } = await db.query('SELECT COUNT(*) FROM packages');
        console.log(`📦 ${count} packages already in DB.`);
    }

    // ── Seed Admin User ────────────────────────────────────────────────────
    const { rows: adminRows } = await db.query(
        `SELECT id FROM users WHERE email = $1`, ['jasperjas@gmail.com']
    );
    if (adminRows.length === 0) {
        const hashed = await bcrypt.hash('jasperwin', 12);
        await db.query(
            `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4)`,
            ['Jasper', 'jasperjas@gmail.com', hashed, 'admin']
        );
        console.log('👑 Admin created → email: jasperjas@gmail.com | password: jasperwin');
    } else {
        console.log('👑 Admin account exists.');
    }
}

// ─── Start Server ─────────────────────────────────────────────────────────────
(async () => {
    try {
        // Test connection first
        await db.query('SELECT 1');
        console.log('✅ Connected to PostgreSQL');

        await bootstrap();

        app.listen(PORT, () =>
            console.log(`🚀 TravelZen Server running on http://localhost:${PORT}`)
        );
    } catch (err) {
        console.error('\n❌ PostgreSQL connection failed!');
        console.error('   Error:', err.message);
        console.error('\n🔧 FIX: Set DATABASE_URL in your .env file, e.g.:');
        console.error('   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE');
        console.error('   Then run: npm run dev\n');
        process.exit(1);
    }
})();
