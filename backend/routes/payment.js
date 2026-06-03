const express  = require('express');
const crypto   = require('crypto');
const Razorpay = require('razorpay');
const db       = require('../db');                    // PostgreSQL pool (to be added)
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

function genBookingRef() {
    return 'TZ-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

let razorpay;
try {
    if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_ID !== 'rzp_test_YOUR_KEY_ID_HERE') {
        razorpay = new Razorpay({
            key_id:     process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
    }
} catch (e) {
    console.warn('⚠️  Razorpay not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env');
}

// POST /api/payment/create-order
router.post('/create-order', authMiddleware, async (req, res, next) => {
    try {
        const { packageId, travelers, couponApplied } = req.body;
        if (!packageId) return res.status(400).json({ message: 'packageId is required.' });

        const pkgRes = await db.query('SELECT * FROM packages WHERE id = $1', [packageId]);
        const pkg = pkgRes.rows[0];
        if (!pkg) return res.status(404).json({ message: 'Package not found.' });

        const numTravelers = Math.max(1, Number(travelers) || 1);
        const basePrice    = pkg.price * numTravelers;
        const taxes        = 4000;
        let totalPrice     = basePrice + taxes;

        // Simple coupons
        if (couponApplied === 'TRAVEL10') totalPrice = Math.round(totalPrice * 0.9);
        if (couponApplied === 'ZEN20')    totalPrice = Math.round(totalPrice * 0.8);

        if (!razorpay) {
            return res.json({
                demo:        true,
                amount:      totalPrice,
                packageName: pkg.name,
                message:     'Razorpay not configured. Running in demo mode.'
            });
        }

        const order = await razorpay.orders.create({
            amount:   totalPrice * 100,  // paise
            currency: 'INR',
            receipt:  `TZ-${Date.now()}`,
            notes:    { packageId, userId: req.user.id, travelers: numTravelers }
        });

        res.json({
            orderId:      order.id,
            amount:       totalPrice,
            currency:     'INR',
            keyId:        process.env.RAZORPAY_KEY_ID,
            packageName:  pkg.name,
            packageImage: pkg.image,
            userName:     req.user.name,
            userEmail:    req.user.email
        });
    } catch (err) { next(err); }
});

// POST /api/payment/verify
router.post('/verify', authMiddleware, async (req, res, next) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingData } = req.body;

        // ── Demo mode ──────────────────────────────────────────────────────────
        if (!razorpay || req.body.demo) {
            const bookingRef = genBookingRef();
            const result = await db.query(
                `INSERT INTO bookings
                    (user_id, name, email, date, travelers, package_id, package_name,
                     total_price, status, booking_ref, payment_id, coupon_applied)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Confirmed',$9,$10,$11)
                 RETURNING *`,
                [
                    req.user.id,
                    bookingData.name,
                    req.user.email,
                    bookingData.date || null,
                    Number(bookingData.travelers) || 1,
                    bookingData.packageId,
                    bookingData.packageName,
                    Number(bookingData.totalPrice) || 0,
                    bookingRef,
                    'DEMO_' + Date.now(),
                    bookingData.couponApplied || ''
                ]
            );
            return res.status(201).json({ success: true, booking: result.rows[0], message: 'Demo booking confirmed.' });
        }

        // ── Verify Razorpay signature ──────────────────────────────────────────
        const generated = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest('hex');

        if (generated !== razorpay_signature)
            return res.status(400).json({ message: 'Payment verification failed. Invalid signature.' });

        // ── Create confirmed booking ───────────────────────────────────────────
        const bookingRef = genBookingRef();
        const result = await db.query(
            `INSERT INTO bookings
                (user_id, name, email, date, travelers, package_id, package_name,
                 total_price, status, booking_ref, payment_id, payment_order_id, coupon_applied)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Confirmed',$9,$10,$11,$12)
             RETURNING *`,
            [
                req.user.id,
                bookingData.name,
                req.user.email,
                bookingData.date || null,
                Number(bookingData.travelers) || 1,
                bookingData.packageId,
                bookingData.packageName,
                Number(bookingData.totalPrice) || 0,
                bookingRef,
                razorpay_payment_id,
                razorpay_order_id,
                bookingData.couponApplied || ''
            ]
        );
        res.status(201).json({ success: true, booking: result.rows[0] });
    } catch (err) { next(err); }
});

module.exports = router;
