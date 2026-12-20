'use strict';

const mongoose = require('mongoose');

const DestinationSchema = new mongoose.Schema(
    {
        location: { type: String, required: true, trim: true, unique: true },
        description: { type: String, required: true, trim: true },
        sightSeeingLocations: { type: [String], default: [] },
        // Suggested by users, waiting for an admin to approve.
        pendingSightSeeingLocations: { type: [String], default: [] },
    },
    { toJSON: { transform: (_d, ret) => { delete ret.__v; return ret; } } }
);

const Destination = mongoose.model('Destination', DestinationSchema);

module.exports = { Destination };
