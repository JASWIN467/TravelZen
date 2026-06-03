const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');                          // PostgreSQL pool (to be added)
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

function mapUser(u) {
    if (!u) return null;
    return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        phone: u.phone,
        createdAt: u.created_at,
        updatedAt: u.updated_at
    };
}

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
    try {
        const { name, email, password, role } = req.body;
        if (!name || !email || !password)
            return res.status(400).json({ message: 'Name, email, and password are required.' });
        if (password.length < 6)
            return res.status(400).json({ message: 'Password must be at least 6 characters.' });

        const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
        if (existing.rows.length > 0)
            return res.status(409).json({ message: 'Email already registered.' });

        const hashed = await bcrypt.hash(password, 12);
        // In this dev environment, we allow choosing a role. Default is 'user'.
        const userRole = role === 'admin' ? 'admin' : 'user';
        const result = await db.query(
            `INSERT INTO users (name, email, password, role)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email, role`,
            [name.trim(), email.toLowerCase(), hashed, userRole]
        );
        const user = result.rows[0];

        const token = jwt.sign(
            { id: user.id, email: user.email, name: user.name, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        res.status(201).json({ token, user });
    } catch (err) { next(err); }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;
        if (!email || !password)
            return res.status(400).json({ message: 'Email and password are required.' });

        const result = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
        const user = result.rows[0];
        if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(401).json({ message: 'Invalid email or password.' });

        const token = jwt.sign(
            { id: user.id, email: user.email, name: user.name, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
    } catch (err) { next(err); }
});

// GET /api/auth/me
router.get('/me', authMiddleware, async (req, res, next) => {
    try {
        const result = await db.query(
            'SELECT id, name, email, role, phone, created_at FROM users WHERE id = $1',
            [req.user.id]
        );
        const user = result.rows[0];
        if (!user) return res.status(404).json({ message: 'User not found.' });
        res.json(mapUser(user));
    } catch (err) { next(err); }
});

// PATCH /api/auth/profile — update name/phone
router.patch('/profile', authMiddleware, async (req, res, next) => {
    try {
        const { name, phone } = req.body;
        const result = await db.query(
            `UPDATE users SET
                name  = COALESCE(NULLIF($1, ''), name),
                phone = COALESCE(NULLIF($2, ''), phone),
                updated_at = NOW()
             WHERE id = $3
             RETURNING id, name, email, role, phone`,
            [name?.trim() || '', phone?.trim() || '', req.user.id]
        );
        res.json(result.rows[0]);
    } catch (err) { next(err); }
});

// GET /api/auth/users — admin: list all users
router.get('/users', authMiddleware, async (req, res, next) => {
    try {
        if (req.user.role !== 'admin')
            return res.status(403).json({ message: 'Admin only.' });
        const result = await db.query(
            'SELECT id, name, email, role, phone, created_at FROM users ORDER BY created_at DESC'
        );
        res.json(result.rows.map(mapUser));
    } catch (err) { next(err); }
});

module.exports = router;
