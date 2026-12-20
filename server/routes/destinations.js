'use strict';

const express = require('express');
const { Destination } = require('../models/destination');
const { requireUser, requireAdmin } = require('../lib/auth');
const { wrap, validId } = require('../lib/http');

const router = express.Router();

router.get('/destination', wrap(async (_req, res) => {
    res.json(await Destination.find().sort({ location: 1 }));
}));

router.get('/destination/:id', validId, wrap(async (req, res) => {
    const d = await Destination.findById(req.params.id);
    return d ? res.json(d) : res.status(404).json({ error: 'Not found.' });
}));

// Suggest a sightseeing spot. Admins add it directly; anyone else's goes
// to the pending list for an admin to approve.
router.post('/destination/:id', validId, requireUser, wrap(async (req, res) => {
    const name = typeof req.body.sightseeing === 'string' ? req.body.sightseeing.trim() : '';
    if (!name || name.length > 80) return res.status(400).json({ error: 'Give a sightseeing spot of 1-80 characters.' });
    const field = req.user.isAdmin ? 'sightSeeingLocations' : 'pendingSightSeeingLocations';
    const d = await Destination.findByIdAndUpdate(req.params.id, { $addToSet: { [field]: name } }, { new: true });
    return d ? res.status(req.user.isAdmin ? 200 : 202).json(d) : res.status(404).json({ error: 'Not found.' });
}));

// Admin: approve a pending spot.
router.post('/destination/:id/approve', validId, requireAdmin, wrap(async (req, res) => {
    const name = req.body.sightseeing;
    const d = await Destination.findOneAndUpdate(
        { _id: req.params.id, pendingSightSeeingLocations: name },
        { $pull: { pendingSightSeeingLocations: name }, $addToSet: { sightSeeingLocations: name } },
        { new: true }
    );
    return d ? res.json(d) : res.status(404).json({ error: 'No such pending spot.' });
}));

module.exports = router;
