'use strict';

const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema(
    {
        username: { type: String, required: true },
        content: { type: String, required: true, trim: true, maxlength: 500 },
    },
    { timestamps: true }
);

const PostSchema = new mongoose.Schema(
    {
        username: { type: String, required: true, index: true },
        caption: { type: String, trim: true, maxlength: 1000, default: '' },
        destination: { type: String, required: true, index: true },
        sightseeingLocation: { type: String, trim: true, default: '' },
        rating: { type: Number, required: true, min: 1, max: 5 },
        image_id: { type: String, required: true },
        image_url: { type: String, required: true },
        likedBy: { type: [String], default: [] }, // usernames
        comments: [CommentSchema],
    },
    {
        timestamps: true,
        toJSON: {
            virtuals: true,
            transform(_doc, ret) {
                delete ret.__v;
                delete ret.id;
                return ret;
            },
        },
    }
);

PostSchema.virtual('likes').get(function likes() {
    return this.likedBy.length;
});

const Post = mongoose.model('Post', PostSchema);

module.exports = { Post };
