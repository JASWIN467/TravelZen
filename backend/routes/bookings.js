const express = require('express');
const db = require('../db');                          // PostgreSQL pool (to be added)
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

function genBookingRef() {
    return 'TZ-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Helper to map DB row to camelCase for frontend
function mapBooking(b) {
    if (!b) return null;
    return {
        id: b.id,
        bookingRef: b.booking_ref,
        userId: b.user_id,
        name: b.name,
        email: b.email,
        packageId: b.package_id,
        packageName: b.package_name,
        date: b.date,
        travelers: b.travelers,
        totalPrice: Number(b.total_price),
        status: b.status,
        paymentId: b.payment_id,
        paymentOrderId: b.payment_order_id,
        couponApplied: b.coupon_applied,
        specialRequests: b.special_requests,
        createdAt: b.created_at,
        updatedAt: b.updated_at
    };
}

// GET /api/bookings/my — logged-in user's bookings
router.get('/my', authMiddleware, async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.id]
        );
        res.json(result.rows.map(mapBooking));
    } catch (err) { next(err); }
});

// GET /api/bookings/stats — admin analytics  (must be before /:id)
router.get('/stats', adminMiddleware, async (req, res, next) => {
    try {
        const [totalRes, confirmedRes, cancelledRes, revenueRes, monthlyRes, topRes] =
            await Promise.all([
                db.query("SELECT COUNT(*) FROM bookings"),
                db.query("SELECT COUNT(*) FROM bookings WHERE status = 'Confirmed'"),
                db.query("SELECT COUNT(*) FROM bookings WHERE status = 'Cancelled'"),
                db.query("SELECT COALESCE(SUM(total_price),0) AS total FROM bookings WHERE status = 'Confirmed'"),
                db.query(`
                    SELECT
                        EXTRACT(MONTH FROM created_at)::INT AS month,
                        EXTRACT(YEAR  FROM created_at)::INT AS year,
                        COUNT(*) AS count,
                        SUM(total_price) AS revenue
                    FROM bookings
                    WHERE status = 'Confirmed'
                      AND created_at >= NOW() - INTERVAL '6 months'
                    GROUP BY year, month
                    ORDER BY year, month
                `),
                db.query(`
                    SELECT package_name AS "_id", COUNT(*) AS count, SUM(total_price) AS revenue
                    FROM bookings
                    WHERE status = 'Confirmed'
                    GROUP BY package_name
                    ORDER BY count DESC
                    LIMIT 5
                `)
            ]);

        res.json({
            total:       Number(totalRes.rows[0].count),
            confirmed:   Number(confirmedRes.rows[0].count),
            cancelled:   Number(cancelledRes.rows[0].count),
            revenue:     Number(revenueRes.rows[0].total),
            monthly:     monthlyRes.rows.map(m => ({
                _id: { month: m.month, year: m.year },
                count: Number(m.count),
                revenue: Number(m.revenue)
            })),
            topPackages: topRes.rows
        });
    } catch (err) { next(err); }
});

// GET /api/bookings — admin: all bookings
router.get('/', adminMiddleware, async (req, res, next) => {
    try {
        const { status, search } = req.query;
        let query = 'SELECT * FROM bookings WHERE 1=1';
        const params = [];

        if (status && status !== 'all') {
            params.push(status);
            query += ` AND status = $${params.length}`;
        }
        if (search) {
            params.push(`%${search}%`);
            query += ` AND (name ILIKE $${params.length} OR email ILIKE $${params.length} OR package_name ILIKE $${params.length})`;
        }
        query += ' ORDER BY created_at DESC';

        const result = await db.query(query, params);
        res.json(result.rows.map(mapBooking));
    } catch (err) { next(err); }
});

// POST /api/bookings — create booking (auth required)
router.post('/', authMiddleware, async (req, res, next) => {
    try {
        const { name, email, date, travelers, packageId, totalPrice, couponApplied } = req.body;
        if (!name || !email || !packageId)
            return res.status(400).json({ message: 'Name, email, and package are required.' });

        let packageName = 'Unknown Package';
        try {
            const pkg = await db.query('SELECT name FROM packages WHERE id = $1', [packageId]);
            if (pkg.rows[0]) packageName = pkg.rows[0].name;
        } catch (_) { }

        const bookingRef = genBookingRef();
        const result = await db.query(
            `INSERT INTO bookings
                (user_id, name, email, date, travelers, package_id, package_name,
                 total_price, status, booking_ref, coupon_applied)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Confirmed',$9,$10)
             RETURNING *`,
            [
                req.user.id,
                name.trim(),
                req.user.email,          // Always use authenticated user's email
                date || null,
                Number(travelers) || 1,
                packageId,
                packageName,
                Number(totalPrice) || 0,
                bookingRef,
                couponApplied || ''
            ]
        );
        res.status(201).json(mapBooking(result.rows[0]));
    } catch (err) { next(err); }
});

// PATCH /api/bookings/:id/cancel — owner or admin
router.patch('/:id/cancel', authMiddleware, async (req, res, next) => {
    try {
        const found = await db.query('SELECT * FROM bookings WHERE id = $1', [req.params.id]);
        const booking = found.rows[0];
        if (!booking) return res.status(404).json({ message: 'Booking not found.' });

        const isOwner = String(booking.user_id) === String(req.user.id);
        const isAdmin = req.user.role === 'admin';
        if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Forbidden.' });
        if (booking.status === 'Cancelled') return res.status(400).json({ message: 'Booking already cancelled.' });

        const result = await db.query(
            "UPDATE bookings SET status = 'Cancelled', updated_at = NOW() WHERE id = $1 RETURNING *",
            [req.params.id]
        );
        res.json(mapBooking(result.rows[0]));
    } catch (err) { next(err); }
});

// PATCH /api/bookings/:id/payment — update payment info after Razorpay verification
router.patch('/:id/payment', authMiddleware, async (req, res, next) => {
    try {
        const { paymentId, paymentOrderId } = req.body;
        const found = await db.query('SELECT * FROM bookings WHERE id = $1', [req.params.id]);
        if (!found.rows[0]) return res.status(404).json({ message: 'Booking not found.' });

        const result = await db.query(
            `UPDATE bookings SET payment_id = $1, payment_order_id = $2, updated_at = NOW()
             WHERE id = $3 RETURNING *`,
            [paymentId, paymentOrderId, req.params.id]
        );
        res.json(mapBooking(result.rows[0]));
    } catch (err) { next(err); }
});

module.exports = router;
