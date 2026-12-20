'use strict';

// Demo data so a fresh database has something to look at. All people,
// posts and comments are made up.

const { User } = require('../models/user');
const { Post } = require('../models/post');
const { Destination } = require('../models/destination');

const DEMO_PASSWORD = 'voyage123';

const destinations = [
    { location: 'Toronto', description: 'Canada\'s largest city, on the shore of Lake Ontario.', sightSeeingLocations: ['CN Tower', 'Toronto Islands', 'Harbourfront', 'Distillery District'] },
    { location: 'Vancouver', description: 'Mountains, ocean and the seawall, all in one city.', sightSeeingLocations: ['Stanley Park', 'English Bay', 'Granville Island', 'Grouse Mountain'] },
    { location: 'New York', description: 'Five boroughs, endless neighbourhoods.', sightSeeingLocations: ['Central Park', 'Brooklyn Bridge', 'The High Line'] },
    { location: 'California', description: 'Coastline, deserts, redwoods and cities.', sightSeeingLocations: ['Golden Gate Bridge', 'Yosemite', 'Santa Monica Pier'] },
];

const users = [
    { username: 'demo', firstName: 'Demo', lastName: 'Traveller', description: 'Trying out Voyage Views.' },
    { username: 'alex.r', firstName: 'Alex', lastName: 'Rivera', description: 'Weekend trips and long walks.', verified: true },
    { username: 'priya', firstName: 'Priya', lastName: 'Shah', description: 'Photographer. Always chasing golden hour.', verified: true },
    { username: 'sam_k', firstName: 'Sam', lastName: 'Kim', description: 'Coffee, bikes, waterfronts.' },
];

const day = 24 * 60 * 60 * 1000;
const posts = [
    { username: 'priya', destination: 'Toronto', sightseeingLocation: 'Toronto Islands', rating: 5, image: 'toronto-skyline-sunset.jpg', daysAgo: 1,
        caption: 'Took the ferry over just before sunset. The skyline from the island is worth the trip on its own.',
        likedBy: ['alex.r', 'sam_k', 'demo'], comments: [['alex.r', 'This is the shot. Which ferry did you take?'], ['priya', 'Ward\'s Island, the last one before 7.']] },
    { username: 'alex.r', destination: 'Vancouver', sightseeingLocation: 'Stanley Park', rating: 5, image: 'stanley-park.jpg', daysAgo: 3,
        caption: 'Biked the whole seawall around Stanley Park. Flat, about an hour, and the views never stop.',
        likedBy: ['priya', 'sam_k'], comments: [['sam_k', 'Adding this to my list.']] },
    { username: 'sam_k', destination: 'Toronto', sightseeingLocation: 'CN Tower', rating: 4, image: 'cn-tower-aerial.jpg', daysAgo: 6,
        caption: 'Went up the CN Tower on a clear day. You can see right across the lake. Book ahead, the line is long.',
        likedBy: ['priya'], comments: [] },
    { username: 'priya', destination: 'Vancouver', sightseeingLocation: 'English Bay', rating: 4, image: 'english-bay.jpg', daysAgo: 9,
        caption: 'Boats heading out past English Bay. Grab a coffee and sit on the rocks for a while.',
        likedBy: ['alex.r'], comments: [['demo', 'Looks so calm.']] },
    { username: 'alex.r', destination: 'Toronto', sightseeingLocation: 'Harbourfront', rating: 3, image: 'toronto-islands.jpg', daysAgo: 14,
        caption: 'Harbourfront is nice for a walk, but it gets very busy on summer weekends. Go early.',
        likedBy: [], comments: [] },
];

async function seedIfEmpty() {
    if (await Destination.estimatedDocumentCount()) return false;
    await Destination.insertMany(destinations);
    for (const u of users) await new User({ ...u, password: DEMO_PASSWORD }).save();
    if (process.env.ADMIN_PASSWORD) {
        await new User({ username: 'admin', password: process.env.ADMIN_PASSWORD, isAdmin: true, verified: true }).save();
    }
    const now = Date.now();
    for (const p of posts) {
        const at = new Date(now - p.daysAgo * day);
        await Post.create({
            username: p.username,
            destination: p.destination,
            sightseeingLocation: p.sightseeingLocation,
            rating: p.rating,
            caption: p.caption,
            image_id: `seed/${p.image}`,
            image_url: `/seed-images/${p.image}`,
            likedBy: p.likedBy,
            comments: p.comments.map(([username, content], i) => ({ username, content, createdAt: new Date(at.getTime() + (i + 1) * 3600e3) })),
            createdAt: at,
            updatedAt: at,
        });
    }
    console.log(`Seeded demo data (sign in as "demo" / "${DEMO_PASSWORD}")`);
    return true;
}

module.exports = { seedIfEmpty, DEMO_PASSWORD };
