'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UserSchema = new mongoose.Schema(
    {
        username: {
            type: String,
            required: true,
            minlength: 1,
            maxlength: 30,
            trim: true,
            unique: true,
            match: /^[A-Za-z0-9_.-]+$/,
        },
        password: { type: String, required: true, minlength: 6 },
        firstName: { type: String, trim: true, maxlength: 50 },
        lastName: { type: String, trim: true, maxlength: 50 },
        profilePicture: { type: String, trim: true },
        description: { type: String, trim: true, maxlength: 500 },
        verified: { type: Boolean, default: false },
        verificationRequested: { type: Boolean, default: false },
        isAdmin: { type: Boolean, default: false },
    },
    {
        timestamps: true,
        toJSON: {
            // Never send password hashes to the client.
            transform(_doc, ret) {
                delete ret.password;
                delete ret.__v;
                return ret;
            },
        },
    }
);

UserSchema.pre('save', async function hashPassword() {
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 10);
    }
});

UserSchema.methods.checkPassword = function checkPassword(password) {
    return bcrypt.compare(password || '', this.password);
};

const User = mongoose.model('User', UserSchema);

module.exports = { User };
