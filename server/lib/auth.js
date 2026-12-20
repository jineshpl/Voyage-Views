'use strict';

const { User } = require('../models/user');

/** Loads the signed-in user onto req.user, or answers 401. */
async function requireUser(req, res, next) {
    if (!req.session.userId) return res.status(401).json({ error: 'Sign in first.' });
    try {
        const user = await User.findById(req.session.userId);
        if (!user) return res.status(401).json({ error: 'Sign in first.' });
        req.user = user;
        return next();
    } catch (err) {
        return next(err);
    }
}

/** Like requireUser, but the user must also be an admin. */
function requireAdmin(req, res, next) {
    requireUser(req, res, (err) => {
        if (err) return next(err);
        if (!req.user.isAdmin) return res.status(403).json({ error: 'Admins only.' });
        return next();
    });
}

module.exports = { requireUser, requireAdmin };
