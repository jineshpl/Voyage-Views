'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { User } = require('../models/user');
const { Post } = require('../models/post');
const { requireUser, requireAdmin } = require('../lib/auth');
const { wrap, validId } = require('../lib/http');

const router = express.Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

const PROFILE_FIELDS = ['firstName', 'lastName', 'profilePicture', 'description'];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

function signIn(req, user) {
    return new Promise((resolve, reject) => {
        // New session id on sign-in (prevents session fixation).
        req.session.regenerate((err) => {
            if (err) return reject(err);
            req.session.userId = String(user._id);
            req.session.username = user.username;
            return resolve();
        });
    });
}

// Sign up. Response shape kept for the existing frontend: {status: 0|1, currentUser}.
router.post('/users', loginLimiter, wrap(async (req, res) => {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || password.length < 6) {
        return res.status(400).json({ status: 1, error: 'Username and a password of at least 6 characters are required.' });
    }
    if (await User.exists({ username })) {
        return res.status(409).json({ status: 1, error: 'That username is taken.' });
    }
    const user = new User({ username, password, ...pick(req.body, PROFILE_FIELDS) });
    try {
        await user.save();
    } catch (err) {
        if (err.name === 'ValidationError') return res.status(400).json({ status: 1, error: err.message });
        throw err;
    }
    await signIn(req, user);
    return res.status(201).json({ status: 0, currentUser: user });
}));

// Sign in: {status: 0 ok, 1 no such user, 2 wrong password}.
router.post('/users/login', loginLimiter, wrap(async (req, res) => {
    const { username, password } = req.body;
    const user = typeof username === 'string' ? await User.findOne({ username }) : null;
    if (!user) return res.json({ status: 1, currentUser: undefined });
    if (!(await user.checkPassword(password))) return res.json({ status: 2, currentUser: undefined });
    await signIn(req, user);
    return res.json({ status: 0, currentUser: user, isAdmin: user.isAdmin });
}));

router.get('/users/logout', (req, res, next) => {
    req.session.destroy((err) => {
        if (err) return next(err);
        res.clearCookie('vv.sid');
        return res.json({ status: 0, currentUser: undefined });
    });
});

router.get('/users/check-session', wrap(async (req, res) => {
    // Signed out is a normal state, not an error: 200 with currentUser null.
    const user = req.session.userId ? await User.findById(req.session.userId) : null;
    if (!user) return res.json({ currentUser: null });
    return res.json({ currentUser: user });
}));

// What anyone may see about a traveller, plus totals from their posts. Also how
// the sign-up form checks that a username is free: {status: 0 taken, 1 free}.
// Fields are listed one by one so that new ones on the user stay private: last
// names, admin rights and verification requests are nobody else's business.
router.get('/user/:username', wrap(async (req, res) => {
    const user = await User.findOne({ username: req.params.username });
    if (!user) return res.json({ status: 1, user: undefined });
    const [totals] = await Post.aggregate([
        { $match: { username: user.username } },
        { $group: {
            _id: null,
            posts: { $sum: 1 },
            likes: { $sum: { $size: '$likedBy' } },
            averageRating: { $avg: '$rating' },
            destinations: { $addToSet: '$destination' },
        } },
    ]);
    const { posts, likes, averageRating, destinations } = totals || { posts: 0, likes: 0, averageRating: null, destinations: [] };
    return res.json({
        status: 0,
        user: {
            username: user.username,
            firstName: user.firstName,
            description: user.description,
            verified: user.verified,
            joinedAt: user.createdAt,
        },
        stats: { posts, likes, averageRating, destinations: destinations.sort() },
    });
}));

// Admin: list users (no password hashes, ever).
router.get('/users', requireAdmin, wrap(async (_req, res) => {
    res.json(await User.find().sort({ createdAt: -1 }));
}));

// Update a profile. Users may edit their own profile fields and ask to be
// verified; only admins may set verified/isAdmin.
router.patch('/users/:id', validId, requireUser, wrap(async (req, res) => {
    const self = String(req.user._id) === req.params.id;
    if (!self && !req.user.isAdmin) return res.status(403).json({ status: 2, error: 'Not your account.' });

    const update = self ? pick(req.body, [...PROFILE_FIELDS, 'verificationRequested']) : {};
    if (req.user.isAdmin) Object.assign(update, pick(req.body, ['verified', 'isAdmin']));
    if (update.verified === true) update.verificationRequested = false;

    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ status: 1, error: 'User not found.' });
    return res.json({ status: 0, message: 'Update successful', user });
}));

// Change your own password: {status: 0 ok, 2 wrong current password}.
router.patch('/user/password/:id', validId, requireUser, wrap(async (req, res) => {
    if (String(req.user._id) !== req.params.id) return res.status(403).json({ status: 3, error: 'Not your account.' });
    if (!(await req.user.checkPassword(req.body.currentPassword))) return res.json({ status: 2, user: undefined });
    if (typeof req.body.newPassword !== 'string' || req.body.newPassword.length < 6) {
        return res.status(400).json({ status: 4, error: 'New password must be at least 6 characters.' });
    }
    req.user.password = req.body.newPassword;
    await req.user.save();
    return res.json({ status: 0, message: 'Update successful', user: req.user });
}));

module.exports = router;
