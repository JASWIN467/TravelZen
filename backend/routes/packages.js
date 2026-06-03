const express = require('express');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const db      = require('../db');                     // PostgreSQL pool (to be added)
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

const router = express.Router();

// ── Multer setup ─────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = 'uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        cb(null, dir);
    },
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|webp/;
        if (allowed.test(path.extname(file.originalname).toLowerCase())) cb(null, true);
        else cb(new Error('Only image files are allowed.'));
    }
});

// Helpers to map DB rows to camelCase for frontend
function mapPackage(p) {
    if (!p) return null;
    return {
        id: p.id,
        name: p.name,
        price: Number(p.price),
        duration: b?.duration || p.duration, // Note: some routes might have mixed data
        places: p.places,
        description: p.description,
        image: p.image,
        category: p.category,
        rating: Number(p.rating || 0),
        reviewCount: b?.reviewCount || p.review_count || 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at
    };
}
// Correcting mapPackage - it was using 'b' which is not defined
function mapPackageFixed(p) {
    if (!p) return null;
    return {
        id: p.id,
        name: p.name,
        price: Number(p.price),
        pricingInfo: p.pricing_info,
        duration: p.duration,
        places: p.places,
        description: p.description,
        image: p.image,
        category: p.category,
        rating: Number(p.rating || 0),
        reviewCount: p.review_count || 0,
        createdAt: p.created_at,
        updatedAt: p.updated_at
    };
}

function mapReview(r) {
    if (!r) return null;
    return {
        id: r.id,
        userId: r.user_id,
        packageId: r.package_id,
        userName: r.user_name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at
    };
}

// GET /api/packages — public, with optional search & category/price filter
router.get('/', async (req, res, next) => {
    try {
        const { search, category, minPrice, maxPrice } = req.query;
        let query = 'SELECT * FROM packages WHERE 1=1';
        const params = [];

        if (search) {
            params.push(`%${search}%`);
            query += ` AND (name ILIKE $${params.length} OR places ILIKE $${params.length} OR description ILIKE $${params.length})`;
        }
        if (category && category !== 'all') {
            params.push(category);
            query += ` AND category = $${params.length}`;
        }
        if (minPrice) {
            params.push(Number(minPrice));
            query += ` AND price >= $${params.length}`;
        }
        if (maxPrice) {
            params.push(Number(maxPrice));
            query += ` AND price <= $${params.length}`;
        }
        query += ' ORDER BY created_at ASC';

        const result = await db.query(query, params);
        res.json(result.rows.map(mapPackageFixed));
    } catch (err) { next(err); }
});

// GET /api/packages/:id — public
router.get('/:id', async (req, res, next) => {
    try {
        const result = await db.query('SELECT * FROM packages WHERE id = $1', [req.params.id]);
        const pkg = result.rows[0];
        if (!pkg) return res.status(404).json({ message: 'Package not found.' });
        res.json(mapPackageFixed(pkg));
    } catch (err) { next(err); }
});

// POST /api/packages — admin only
router.post('/', adminMiddleware, upload.single('image'), async (req, res, next) => {
    try {
        const { name, price, pricingInfo, duration, places, description, category } = req.body;
        if (!name || !price || !duration || !places || !description)
            return res.status(400).json({ message: 'All fields are required.' });

        const image = req.file
            ? `/uploads/${req.file.filename}`
            : 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1350&q=80';

        const result = await db.query(
            `INSERT INTO packages (name, price, pricing_info, duration, places, description, image, category)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
            [name, Number(price), pricingInfo, duration, places, description, image, category || 'adventure']
        );
        res.status(201).json(mapPackageFixed(result.rows[0]));
    } catch (err) { next(err); }
});

// PUT /api/packages/:id — admin only
router.put('/:id', adminMiddleware, upload.single('image'), async (req, res, next) => {
    try {
        const { name, price, pricingInfo, duration, places, description, category } = req.body;
        const imageUpdate = req.file ? `, image = '/uploads/${req.file.filename}'` : '';

        const result = await db.query(
            `UPDATE packages SET
                name = $1, price = $2, pricing_info = $3, duration = $4, places = $5,
                description = $6, category = $7, updated_at = NOW()
                ${imageUpdate}
             WHERE id = $8 RETURNING *`,
            [name, Number(price), pricingInfo, duration, places, description, category, req.params.id]
        );
        const pkg = result.rows[0];
        if (!pkg) return res.status(404).json({ message: 'Package not found.' });
        res.json(mapPackageFixed(pkg));
    } catch (err) { next(err); }
});

// DELETE /api/packages/:id — admin only
router.delete('/:id', adminMiddleware, async (req, res, next) => {
    try {
        const result = await db.query('DELETE FROM packages WHERE id = $1 RETURNING id', [req.params.id]);
        if (!result.rows[0]) return res.status(404).json({ message: 'Package not found.' });
        res.json({ message: 'Package deleted successfully.' });
    } catch (err) { next(err); }
});

// GET /api/packages/:id/reviews — public
router.get('/:id/reviews', async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT * FROM reviews WHERE package_id = $1 ORDER BY created_at DESC LIMIT 20',
            [req.params.id]
        );
        res.json(result.rows.map(mapReview));
    } catch (err) { next(err); }
});

// POST /api/packages/:id/reviews — auth required
router.post('/:id/reviews', authMiddleware, async (req, res, next) => {
    try {
        const { rating, comment } = req.body;
        if (!rating || !comment)
            return res.status(400).json({ message: 'Rating and comment required.' });
        if (rating < 1 || rating > 5)
            return res.status(400).json({ message: 'Rating must be between 1 and 5.' });

        const pkg = await db.query('SELECT id FROM packages WHERE id = $1', [req.params.id]);
        if (!pkg.rows[0]) return res.status(404).json({ message: 'Package not found.' });

        const review = await db.query(
            `INSERT INTO reviews (user_id, package_id, rating, comment, user_name)
             VALUES ($1,$2,$3,$4,$5) RETURNING *`,
            [req.user.id, req.params.id, Number(rating), comment.trim(), req.user.name]
        );

        // Update package average rating
        const avgRes = await db.query(
            'SELECT AVG(rating) AS avg, COUNT(*) AS cnt FROM reviews WHERE package_id = $1',
            [req.params.id]
        );
        const { avg, cnt } = avgRes.rows[0];
        await db.query(
            'UPDATE packages SET rating = $1, review_count = $2 WHERE id = $3',
            [Math.round(Number(avg) * 10) / 10, Number(cnt), req.params.id]
        );

        res.status(201).json(mapReview(review.rows[0]));
    } catch (err) {
        if (err.code === '23505') // unique_violation
            return res.status(409).json({ message: 'You have already reviewed this package.' });
        next(err);
    }
});

module.exports = router;
