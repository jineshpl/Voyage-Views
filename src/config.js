// API requests use relative paths: in development the CRA dev server
// proxies them to the API (see "proxy" in package.json), and in production
// Express serves the app and the API from the same origin.
const config = { api_host: '' };

export default config;
