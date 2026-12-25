'use strict';

const mongoose = require('mongoose');

// A post someone kept for later. Saves live in their own collection, not on the
// post or the user, because both of those are sent to other people and who saved
// what is private.
const SaveSchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post', required: true, index: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);
SaveSchema.index({ user: 1, post: 1 }, { unique: true });

const Save = mongoose.model('Save', SaveSchema);

module.exports = { Save };
