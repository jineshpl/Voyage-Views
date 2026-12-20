'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const MongoStore = require('connect-mongo');
const { createApp } = require('./server/app');
const { seedIfEmpty } = require('./server/seed');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/voyageviews';
const PORT = Number(process.env.PORT) || 5000;

async function main() {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    if (process.env.SEED_DEMO_DATA !== 'false') await seedIfEmpty();

    const sessionStore = MongoStore.create({ client: mongoose.connection.getClient(), ttl: 7 * 24 * 60 * 60 });
    const app = createApp({ sessionStore });
    app.listen(PORT, () => console.log(`Voyage Views listening on http://localhost:${PORT}`));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
