const express = require('express');
const db      = require('../db');                     // PostgreSQL pool (to be added)
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

function mapPackage(p) {
    if (!p) return null;
    return {
        id: p.id,
        name: p.name,
        price: Number(p.price),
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

// GET /api/wishlist — get user's wishlist (full package details)
router.get('/', authMiddleware, async (req, res, next) => {
    try {
        const result = await db.query(
            `SELECT p.*
             FROM packages p
             INNER JOIN wishlists w ON w.package_id = p.id
             WHERE w.user_id = $1`,
            [req.user.id]
        );
        res.json(result.rows.map(mapPackage));
    } catch (err) { next(err); }
});

// POST /api/wishlist/toggle — add or remove
router.post('/toggle', authMiddleware, async (req, res, next) => {
    try {
        const { packageId } = req.body;
        if (!packageId) return res.status(400).json({ message: 'packageId is required.' });

        const existing = await db.query(
            'SELECT 1 FROM wishlists WHERE user_id = $1 AND package_id = $2',
            [req.user.id, packageId]
        );

        if (existing.rows.length > 0) {
            await db.query(
                'DELETE FROM wishlists WHERE user_id = $1 AND package_id = $2',
                [req.user.id, packageId]
            );
            res.json({ added: false, message: 'Removed from wishlist.' });
        } else {
            await db.query(
                'INSERT INTO wishlists (user_id, package_id) VALUES ($1, $2)',
                [req.user.id, packageId]
            );
            res.json({ added: true, message: 'Added to wishlist.' });
        }
    } catch (err) { next(err); }
});

module.exports = router;
