# Voyage Views

Voyage Views is a travel review site: people post a photo from a trip, rate it,
tag the destination and the spot, and others can like, comment, search and
filter to decide where to go next.

![Demo: searching and filtering posts, signing in, liking and commenting, and creating a new post](docs/demo.gif)

*Searching, filtering and sorting posts, signing in, liking and commenting, then sharing a new trip. [Full-quality video (MP4)](docs/demo.mp4).*

Built as a team project for CSC309 (Web Programming) at the University of
Toronto by Sebastian Botero, Jasmeen Sran, Isha Surani and Jinesh Patel, and
modernized since.

## Features

- **Browse and discover**: full-text search over captions, spots and
  destinations; filter by destination and star rating; sort by newest, most
  liked or highest rated; or jump to a random destination.
- **Share a trip**: upload a photo (JPEG, PNG, WebP or GIF), rate it, pick the
  destination and sightseeing spot. Suggest a new spot and an admin approves it.
- **Engage**: one like per person (toggle on and off), comments, and deleting
  your own posts.
- **Save for later**: bookmark any post and find it under **Saved**, grouped by destination. The list is private to you.
- **Traveller pages**: tap a name on any post or comment to see that person's bio,
  posts, the destinations they've reviewed and their average rating. Last names
  aren't shown.
- **Profiles**: a profile page with your own posts, editable name and bio, and a
  "Verify me" request that admins review on the **Verify Users** page.

## Tech

| Layer | Stack |
|---|---|
| Frontend | React 17, React Router 5, React Bootstrap (Create React App 5) |
| API | Node 22, Express 4, Mongoose 8, express-session with a MongoDB session store |
| Storage | MongoDB for data; photos on Cloudinary, or on local disk when Cloudinary isn't configured |
| Quality | `node:test` + Supertest API tests against a real MongoDB, GitHub Actions CI, Docker |

## Run it locally

### With Docker (easiest)

```sh
docker compose up --build
```

Open <http://localhost:5000>. An empty database is seeded with demo
destinations, people and posts. Sign in as **demo** / **voyage123**.

### Without Docker

You need Node 20+ and a MongoDB server (local, Docker, or Atlas).

```sh
npm install
cp .env.example .env          # then edit MONGODB_URI if your database isn't local
docker run -d -p 27017:27017 mongo:7   # if you don't have MongoDB running
npm run dev                   # API on :5000 and the React dev server on :3000
```

For a production-style run, `npm run build` and then `npm start`, which serves
the API and the built app from <http://localhost:5000>.

### Configuration

All settings are environment variables (see [`.env.example`](.env.example)):

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string. Default `mongodb://127.0.0.1:27017/voyageviews`. |
| `SESSION_SECRET` | Signs session cookies. Required when `NODE_ENV=production`. |
| `CLOUDINARY_URL` | Optional. Stores uploads on Cloudinary instead of `./uploads`. |
| `ADMIN_PASSWORD` | Optional. Seeds an `admin` account with this password. |
| `SEED_DEMO_DATA` | `false` to skip demo data on an empty database. |

## Tests

```sh
npm test        # API tests; needs MongoDB at MONGODB_URI (a throwaway database is used)
npm run build   # also lints the React code
```

The tests cover sign-up and sign-in, posting with an upload, likes, saves, comments,
deleting, search and sorting, and the access rules below. CI runs them on every
push and pull request against a MongoDB service container.

## Security notes

- Secrets come from the environment; none are in the code.
- Passwords are hashed with bcrypt and never sent to the browser.
- Posts, comments and likes are attributed to the signed-in user from the
  session, never from the request body.
- Users can only edit their own profile; only admins can verify users, grant
  admin, list accounts or approve sightseeing spots.
- Sessions rotate on sign-in, cookies are `HttpOnly` and `SameSite=Lax` (and
  `Secure` in production), sign-in and sign-up are rate limited, and Helmet sets
  security headers.

> Earlier versions of this repository committed a database URI, a Cloudinary key
> and a hosting login. They have been removed from the code, but they remain in
> old commits, so treat them as public and don't reuse them.

## API

| Method | Path | Auth | What |
|---|---|---|---|
| `GET` | `/posts?destination=&rating=&q=&sort=recent\|top\|rating&username=&saved=true` | (`saved` needs a user) | List posts (`destination` and `rating` take comma-separated values; `saved=true` keeps only your saved posts) |
| `POST` | `/posts` | user | Create a post (multipart: `image`, `destination`, `rating`, `sightseeingLocation`, `caption`) |
| `POST` | `/posts/:id` | user | Add a comment `{content}` |
| `PUT` | `/posts/:id/like` | user | Like or unlike `{liked: true\|false}` |
| `PUT` | `/posts/:id/save` | user | Save for later or undo `{saved: true\|false}` |
| `DELETE` | `/posts/:id` | author or admin | Delete a post |
| `GET` | `/destination` | | Destinations and their sightseeing spots |
| `POST` | `/destination/:id` | user | Suggest a spot `{sightseeing}` (admins add it directly) |
| `POST` | `/destination/:id/approve` | admin | Approve a suggested spot |
| `POST` | `/users` | | Sign up `{username, password}` |
| `POST` | `/users/login` · `GET /users/logout` · `GET /users/check-session` | | Session |
| `PATCH` | `/users/:id` | self or admin | Update profile fields; admins can set `verified` / `isAdmin` |
| `PATCH` | `/user/password/:id` | self | Change password `{currentPassword, newPassword}` |
| `GET` | `/users` | admin | List users |

## Project layout

```
server.js              entry point: connect to MongoDB, seed, start Express
server/app.js          the Express app (middleware, routes, static build)
server/routes/         posts, users, destinations
server/models/         Mongoose models
server/seed/           demo data and photos
server/test/           API tests
src/                   React app
```
