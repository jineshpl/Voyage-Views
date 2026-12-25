'use strict';

const express = require('express');
const multer = require('multer');
const { Post } = require('../models/post');
const { Destination } = require('../models/destination');
const { Save } = require('../models/save');
const { requireUser } = require('../lib/auth');
const { wrap, validId } = require('../lib/http');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const asList = (v) => (v === undefined ? [] : [].concat(v).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean));

const SORTS = {
    recent: { createdAt: -1 },
    top: { likeCount: -1, createdAt: -1 },
    rating: { rating: -1, createdAt: -1 },
};

function createPostsRouter({ imageStore }) {
    const router = express.Router();
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 8 * 1024 * 1024 },
        fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
    });

    /**
     * List posts. Optional query:
     *   destination=Toronto,Vancouver  rating=4,5  username=alex
     *   q=text (caption, spot or destination)  sort=recent|top|rating
     *   saved=true (only posts the signed-in user saved)
     */
    router.get('/posts', wrap(async (req, res) => {
        const match = {};
        const destinations = asList(req.query.destination);
        const ratings = asList(req.query.rating).map(Number).filter((n) => n >= 1 && n <= 5);
        if (destinations.length) match.destination = { $in: destinations };
        if (ratings.length) match.rating = { $in: ratings };
        if (typeof req.query.username === 'string') match.username = req.query.username;
        if (typeof req.query.q === 'string' && req.query.q.trim()) {
            const rx = new RegExp(escapeRegex(req.query.q.trim().slice(0, 100)), 'i');
            match.$or = [{ caption: rx }, { sightseeingLocation: rx }, { destination: rx }];
        }
        const myId = req.session.userId;
        if (req.query.saved === 'true') {
            if (!myId) return res.status(401).json({ error: 'Sign in first.' });
            match._id = { $in: await Save.distinct('post', { user: myId }) };
        }
        const sort = SORTS[req.query.sort] || SORTS.recent;

        const ids = await Post.aggregate([
            { $match: match },
            { $addFields: { likeCount: { $size: '$likedBy' } } },
            { $sort: sort },
            { $limit: 200 },
            { $project: { _id: 1 } },
        ]);
        const byId = new Map((await Post.find({ _id: { $in: ids.map((d) => d._id) } })).map((p) => [String(p._id), p]));
        const me = req.session.username;
        const saved = new Set(
            myId ? (await Save.distinct('post', { user: myId, post: { $in: ids.map((d) => d._id) } })).map(String) : []
        );
        return res.json(ids.map(({ _id }) => {
            const p = byId.get(String(_id)).toJSON();
            p.likedByMe = Boolean(me && p.likedBy.includes(me));
            p.savedByMe = saved.has(String(_id));
            delete p.likedBy;
            return p;
        }));
    }));

    // Create a post (multipart form with an `image` file). The author is the
    // signed-in user, never a form field.
    router.post('/posts', requireUser, upload.single('image'), wrap(async (req, res) => {
        if (!req.file) return res.status(400).json({ error: 'Attach a JPEG, PNG, WebP or GIF image (max 8 MB).' });
        const rating = Number(req.body.rating);
        if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Rating must be 1-5.' });
        if (!(await Destination.exists({ location: req.body.destination }))) {
            return res.status(400).json({ error: 'Unknown destination.' });
        }
        const image = await imageStore.save(req.file);
        const post = await Post.create({
            username: req.user.username,
            caption: req.body.caption || '',
            destination: req.body.destination,
            sightseeingLocation: req.body.sightseeingLocation || '',
            rating,
            image_id: image.id,
            image_url: image.url,
        });
        return res.status(201).json(post);
    }));

    // Add a comment as the signed-in user.
    router.post('/posts/:id', validId, requireUser, wrap(async (req, res) => {
        const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
        if (!content || content.length > 500) return res.status(400).json({ error: 'Comments are 1-500 characters.' });
        const comment = { username: req.user.username, content };
        const post = await Post.findByIdAndUpdate(req.params.id, { $push: { comments: comment } }, { new: true });
        if (!post) return res.status(404).json({ error: 'Not found.' });
        return res.status(201).json({ comment: post.comments[post.comments.length - 1], post });
    }));

    // Like or unlike. Idempotent per user, so counts can't be inflated.
    router.put('/posts/:id/like', validId, requireUser, wrap(async (req, res) => {
        const op = req.body.liked === false ? '$pull' : '$addToSet';
        const post = await Post.findByIdAndUpdate(req.params.id, { [op]: { likedBy: req.user.username } }, { new: true });
        if (!post) return res.status(404).json({ error: 'Not found.' });
        return res.json({ likes: post.likedBy.length, likedByMe: post.likedBy.includes(req.user.username) });
    }));

    // Save a post for later, or take it off the list. Idempotent, and private:
    // nobody else is told, not even the author.
    router.put('/posts/:id/save', validId, requireUser, wrap(async (req, res) => {
        const key = { user: req.user._id, post: req.params.id };
        if (req.body.saved === false) {
            await Save.deleteOne(key);
            return res.json({ savedByMe: false });
        }
        if (!(await Post.exists({ _id: req.params.id }))) return res.status(404).json({ error: 'Not found.' });
        try {
            await Save.updateOne(key, { $setOnInsert: key }, { upsert: true });
        } catch (err) {
            if (err.code !== 11000) throw err; // two clicks at once: it's saved either way
        }
        return res.json({ savedByMe: true });
    }));

    // Delete your own post (admins may delete any).
    router.delete('/posts/:id', validId, requireUser, wrap(async (req, res) => {
        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: 'Not found.' });
        if (post.username !== req.user.username && !req.user.isAdmin) {
            return res.status(403).json({ error: 'You can only delete your own posts.' });
        }
        await post.deleteOne();
        await Save.deleteMany({ post: post._id });
        await imageStore.remove(post.image_id).catch(() => {});
        return res.status(204).end();
    }));

    return router;
}

module.exports = { createPostsRouter };
