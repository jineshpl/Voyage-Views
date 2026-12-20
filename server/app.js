'use strict';

const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const { createImageStore } = require('./lib/imageStore');
const { createPostsRouter } = require('./routes/posts');
const usersRouter = require('./routes/users');
const destinationsRouter = require('./routes/destinations');

/**
 * Builds the Express app. `sessionStore` is optional (defaults to the
 * in-memory store, fine for tests); production passes a Mongo-backed one.
 */
function createApp({ sessionStore, sessionSecret = process.env.SESSION_SECRET, imageStore = createImageStore() } = {}) {
    const isProd = process.env.NODE_ENV === 'production';
    if (isProd && !sessionSecret) throw new Error('SESSION_SECRET must be set in production.');

    const app = express();
    app.disable('x-powered-by');
    if (isProd) app.set('trust proxy', 1);

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                'img-src': ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
            },
        },
        crossOriginEmbedderPolicy: false,
    }));
    app.use(express.json({ limit: '100kb' }));
    app.use(session({
        name: 'vv.sid',
        secret: sessionSecret || 'dev-only-secret-change-me',
        resave: false,
        saveUninitialized: false,
        store: sessionStore,
        cookie: { httpOnly: true, sameSite: 'lax', secure: isProd, maxAge: 7 * 24 * 60 * 60 * 1000 },
    }));

    app.get('/api/health', (_req, res) => res.json({ ok: true }));
    app.use(usersRouter);
    app.use(destinationsRouter);
    app.use(createPostsRouter({ imageStore }));

    if (imageStore.kind === 'local') {
        app.use('/uploads', express.static(imageStore.dir, { maxAge: '7d', fallthrough: false }));
    }
    app.use('/seed-images', express.static(path.join(__dirname, 'seed', 'images'), { maxAge: '7d' }));

    // The React build, with client-side routes falling back to index.html.
    const build = path.join(__dirname, '..', 'build');
    app.use(express.static(build));
    app.get('*', (req, res, next) => {
        if (req.accepts('html')) return res.sendFile(path.join(build, 'index.html'), (err) => err && next());
        return next();
    });

    app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
    // eslint-disable-next-line no-unused-vars
    app.use((err, _req, res, _next) => {
        if (err.name === 'MulterError') return res.status(400).json({ error: err.message });
        console.error(err);
        return res.status(500).json({ error: 'Something went wrong.' });
    });

    return app;
}

module.exports = { createApp };
