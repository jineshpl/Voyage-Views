'use strict';

const mongoose = require('mongoose');

/** Wraps an async route so rejected promises reach the error handler. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** 404 for anything that isn't a valid ObjectId in :id. */
function validId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Not found.' });
    return next();
}

module.exports = { wrap, validId };
