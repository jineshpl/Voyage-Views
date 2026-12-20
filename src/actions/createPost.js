import ENV from './../config.js';

const API_HOST = ENV.api_host;

/** Upload a new post from a form holding image, destination, rating, etc. */
export const createPost = async (form) => {
    const data = new FormData(form);
    if (data.get('sightseeingLocation') === '__suggest__') data.set('sightseeingLocation', '');
    const res = await fetch(`${API_HOST}/posts`, { method: 'POST', body: data });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || "The post couldn't be added.");
    return body;
};

/** Suggest a sightseeing spot for a destination (admins approve it). */
export const suggestSpot = async (destinationId, sightseeing) => {
    const res = await fetch(`${API_HOST}/destination/${destinationId}`, {
        method: 'POST',
        body: JSON.stringify({ sightseeing }),
        headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Could not send suggestion.');
    return res.status === 202 ? 'pending' : 'added';
};
