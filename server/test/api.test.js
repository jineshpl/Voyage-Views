'use strict';

// API tests. Needs a MongoDB to talk to: MONGODB_URI (a throwaway database
// is created and dropped), defaulting to a local server.

const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../app');
const { createImageStore } = require('../lib/imageStore');
const { seedIfEmpty, DEMO_PASSWORD } = require('../seed');
const { User } = require('../models/user');
const { Save } = require('../models/save');

const base = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/voyageviews';
const uri = base.replace(/\/[^/?]*(\?|$)/, `/vv_test_${process.pid}$1`);
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c636000010000050001a5f645400000000049454e44ae426082', 'hex');

let app;

before(async () => {
    await mongoose.connect(uri);
    app = createApp({ imageStore: createImageStore({ cloudinaryUrl: '', uploadDir: path.join(os.tmpdir(), `vv-uploads-${process.pid}`) }) });
});
after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});
beforeEach(async () => {
    await mongoose.connection.dropDatabase();
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
    await seedIfEmpty();
});

async function signIn(username = 'demo', password = DEMO_PASSWORD) {
    const agent = request.agent(app);
    const res = await agent.post('/users/login').send({ username, password });
    assert.equal(res.body.status, 0, `login as ${username}`);
    return agent;
}

test('seeded posts list newest first, without password hashes or like lists', async () => {
    const res = await request(app).get('/posts').expect(200);
    assert.equal(res.body.length, 5);
    const dates = res.body.map((p) => Date.parse(p.createdAt));
    assert.deepEqual(dates, [...dates].sort((a, b) => b - a));
    assert.equal(res.body[0].likes, 3);
    assert.equal(res.body[0].likedBy, undefined);
    assert.equal(res.body[0].likedByMe, false);
});

test('posts filter by destination, rating and text, and sort by likes or rating', async () => {
    const byDest = await request(app).get('/posts?destination=Vancouver');
    assert.ok(byDest.body.length === 2 && byDest.body.every((p) => p.destination === 'Vancouver'));
    const byRating = await request(app).get('/posts?rating=4,5&destination=Toronto');
    assert.deepEqual(byRating.body.map((p) => p.rating).sort(), [4, 5]);
    const search = await request(app).get('/posts?q=seawall');
    assert.equal(search.body.length, 1);
    assert.equal(search.body[0].sightseeingLocation, 'Stanley Park');
    const regexy = await request(app).get('/posts?q=' + encodeURIComponent('.*('));
    assert.equal(regexy.status, 200);
    const top = await request(app).get('/posts?sort=top');
    assert.deepEqual(top.body.map((p) => p.likes), [3, 2, 1, 1, 0]);
    const rated = await request(app).get('/posts?sort=rating');
    assert.equal(rated.body.at(-1).rating, 3);
});

test('signing in returns the user without a password and sets a session', async () => {
    const agent = await signIn();
    const me = await agent.get('/users/check-session').expect(200);
    assert.equal(me.body.currentUser.username, 'demo');
    assert.equal(me.body.currentUser.password, undefined);
    const bad = await request(app).post('/users/login').send({ username: 'demo', password: 'nope' });
    assert.equal(bad.body.status, 2);
    const out = await request(app).get('/users/check-session').expect(200);
    assert.equal(out.body.currentUser, null);
});

test('sign-up hashes the password and rejects duplicates', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/users').send({ username: 'newbie', password: 'secret123' }).expect(201);
    assert.equal(res.body.currentUser.password, undefined);
    const stored = await User.findOne({ username: 'newbie' });
    assert.notEqual(stored.password, 'secret123');
    await agent.get('/users/check-session').expect(200);
    await request(app).post('/users').send({ username: 'newbie', password: 'secret123' }).expect(409);
    await request(app).post('/users').send({ username: 'x', password: '1' }).expect(400);
});

test('creating, commenting on and liking posts need a signed-in user', async () => {
    const [post] = (await request(app).get('/posts')).body;
    await request(app).post(`/posts/${post._id}`).send({ content: 'hi' }).expect(401);
    await request(app).put(`/posts/${post._id}/like`).send({}).expect(401);
    await request(app).post('/posts').field('destination', 'Toronto').field('rating', 5).attach('image', PNG, 'a.png').expect(401);
});

test('a signed-in user can post with a photo, as themselves', async () => {
    const agent = await signIn();
    const res = await agent.post('/posts')
        .field('username', 'priya') // ignored: the author comes from the session
        .field('destination', 'Toronto').field('rating', '4').field('caption', 'Lovely')
        .attach('image', PNG, { filename: 'a.png', contentType: 'image/png' })
        .expect(201);
    assert.equal(res.body.username, 'demo');
    assert.match(res.body.image_url, /^\/uploads\/[a-f0-9]{24}\.png$/);
    await agent.get(res.body.image_url).expect(200);
    await agent.post('/posts').field('destination', 'Atlantis').field('rating', '4').attach('image', PNG, 'a.png').expect(400);
    await agent.post('/posts').field('destination', 'Toronto').field('rating', '9').attach('image', PNG, 'a.png').expect(400);
    await agent.post('/posts').field('destination', 'Toronto').field('rating', '4').expect(400);
});

test('likes are one per user and can be undone', async () => {
    const agent = await signIn('sam_k');
    const [post] = (await request(app).get('/posts?sort=rating')).body; // priya's 5-star, liked by sam_k already
    const again = await agent.put(`/posts/${post._id}/like`).send({ liked: true }).expect(200);
    assert.equal(again.body.likes, post.likes);
    const undo = await agent.put(`/posts/${post._id}/like`).send({ liked: false }).expect(200);
    assert.deepEqual(undo.body, { likes: post.likes - 1, likedByMe: false });
    const list = await agent.get('/posts?sort=rating');
    assert.equal(list.body[0].likedByMe, false);
});

test('saving a post is per user, repeatable and can be undone', async () => {
    const agent = await signIn();
    const [first, second] = (await agent.get('/posts')).body;
    assert.equal(first.savedByMe, false);
    await agent.put(`/posts/${first._id}/save`).send({ saved: true }).expect(200, { savedByMe: true });
    await agent.put(`/posts/${first._id}/save`).send({ saved: true }).expect(200, { savedByMe: true });
    assert.equal(await Save.countDocuments(), 1);
    await Promise.all([1, 2, 3, 4].map(() => agent.put(`/posts/${second._id}/save`).send({ saved: true }).expect(200)));
    assert.equal(await Save.countDocuments(), 2);

    const saved = (await agent.get('/posts?saved=true').expect(200)).body;
    assert.deepEqual(saved.map((p) => p._id), [first._id, second._id]);
    assert.ok(saved.every((p) => p.savedByMe));
    const filtered = (await agent.get(`/posts?saved=true&destination=${first.destination}`)).body;
    assert.deepEqual(filtered.map((p) => p._id), [first._id]);

    await agent.put(`/posts/${first._id}/save`).send({ saved: false }).expect(200, { savedByMe: false });
    await agent.put(`/posts/${first._id}/save`).send({ saved: false }).expect(200, { savedByMe: false });
    assert.deepEqual((await agent.get('/posts?saved=true')).body.map((p) => p._id), [second._id]);
});

test('saves are private and need a signed-in user', async () => {
    const demo = await signIn();
    const [post] = (await demo.get('/posts')).body;
    await demo.put(`/posts/${post._id}/save`).send({ saved: true }).expect(200);

    await request(app).get('/posts?saved=true').expect(401);
    await request(app).put(`/posts/${post._id}/save`).send({ saved: true }).expect(401);
    const author = await signIn(post.username);
    assert.deepEqual((await author.get('/posts?saved=true')).body, []);
    assert.equal((await author.get('/posts')).body[0].savedByMe, false);
    const demoId = String((await User.findOne({ username: 'demo' }))._id);
    for (const path of ['/posts', '/user/demo', '/users/check-session']) {
        const text = (await author.get(path)).text;
        assert.ok(!/savedBy(?!Me)|"saves?"/.test(text), path);
    }
    assert.ok(!(await author.get('/posts')).text.includes(demoId));
});

test('saving a missing post is a 404, and deleting a post clears its saves', async () => {
    const demo = await signIn();
    await demo.put('/posts/not-an-id/save').send({ saved: true }).expect(404);
    await demo.put('/posts/0123456789abcdef01234567/save').send({ saved: true }).expect(404);
    const [post] = (await demo.get('/posts?username=priya')).body;
    await demo.put(`/posts/${post._id}/save`).send({ saved: true }).expect(200);
    const author = await signIn('priya');
    await author.delete(`/posts/${post._id}`).expect(204);
    assert.equal(await Save.countDocuments(), 0);
    assert.deepEqual((await demo.get('/posts?saved=true')).body, []);
});

test('comments are attributed to the signed-in user', async () => {
    const agent = await signIn();
    const [post] = (await request(app).get('/posts')).body;
    const res = await agent.post(`/posts/${post._id}`).send({ username: 'priya', content: '  Great tip!  ' }).expect(201);
    assert.equal(res.body.comment.username, 'demo');
    assert.equal(res.body.comment.content, 'Great tip!');
    await agent.post(`/posts/${post._id}`).send({ content: '   ' }).expect(400);
    await agent.post('/posts/not-an-id').send({ content: 'x' }).expect(404);
});

test('only the author (or an admin) can delete a post', async () => {
    const [post] = (await request(app).get('/posts?username=priya')).body;
    const other = await signIn('sam_k');
    await other.delete(`/posts/${post._id}`).expect(403);
    const author = await signIn('priya');
    await author.delete(`/posts/${post._id}`).expect(204);
    await request(app).get('/posts?username=priya').expect((r) => assert.equal(r.body.length, 1));
});

test('users cannot make themselves admin or edit other accounts', async () => {
    const agent = await signIn();
    const me = (await agent.get('/users/check-session')).body.currentUser;
    const res = await agent.patch(`/users/${me._id}`).send({ description: 'Hello', isAdmin: true, verified: true }).expect(200);
    assert.equal(res.body.user.description, 'Hello');
    assert.equal(res.body.user.isAdmin, false);
    assert.equal(res.body.user.verified, false);
    const priya = await User.findOne({ username: 'priya' });
    await agent.patch(`/users/${priya._id}`).send({ description: 'hacked' }).expect(403);
    await request(app).get('/users').expect(401);
    await agent.get('/users').expect(403);
});

test('password changes need the current password', async () => {
    const agent = await signIn();
    const me = (await agent.get('/users/check-session')).body.currentUser;
    const wrong = await agent.patch(`/user/password/${me._id}`).send({ currentPassword: 'nope', newPassword: 'another1' });
    assert.equal(wrong.body.status, 2);
    const ok = await agent.patch(`/user/password/${me._id}`).send({ currentPassword: DEMO_PASSWORD, newPassword: 'another1' });
    assert.equal(ok.body.status, 0);
    await signIn('demo', 'another1');
});

test('sightseeing suggestions from users wait for approval', async () => {
    const [toronto] = (await request(app).get('/destination')).body.filter((d) => d.location === 'Toronto');
    const agent = await signIn();
    const res = await agent.post(`/destination/${toronto._id}`).send({ sightseeing: 'Casa Loma' }).expect(202);
    assert.ok(res.body.pendingSightSeeingLocations.includes('Casa Loma'));
    assert.ok(!res.body.sightSeeingLocations.includes('Casa Loma'));
    await agent.post(`/destination/${toronto._id}/approve`).send({ sightseeing: 'Casa Loma' }).expect(403);
});

test('a traveller page shows public details and totals, and nothing private', async () => {
    await User.updateOne({ username: 'alex.r' }, { isAdmin: true, verificationRequested: true });
    const { body } = await request(app).get('/user/alex.r').expect(200);
    assert.equal(body.status, 0);
    assert.deepEqual(Object.keys(body.user).sort(), ['description', 'firstName', 'joinedAt', 'username', 'verified']);
    assert.equal(body.user.firstName, 'Alex');
    assert.equal(body.user.verified, true);
    assert.deepEqual(body.stats, { posts: 2, likes: 2, averageRating: 4, destinations: ['Toronto', 'Vancouver'] });
    assert.ok(!JSON.stringify(body).includes('Rivera'));
});

test('a traveller without posts has empty totals, and an unknown name is free', async () => {
    const { body } = await request(app).get('/user/demo').expect(200);
    assert.deepEqual(body.stats, { posts: 0, likes: 0, averageRating: null, destinations: [] });
    assert.deepEqual((await request(app).get('/user/nobody').expect(200)).body, { status: 1 });
});

test('the server does not serve its own source files', async () => {
    const res = await request(app).get('/server.js').set('Accept', 'application/javascript');
    assert.notEqual(res.status, 200);
    await request(app).get('/package.json').set('Accept', 'application/json').expect(404);
});
