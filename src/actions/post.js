import ENV from './../config.js';

const API_HOST = ENV.api_host;
const json = (body) => ({
    body: JSON.stringify(body),
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
});

/**
 * Fetch posts. `filters` may hold destination (array), rating (array),
 * q (text), sort ('recent' | 'top' | 'rating') and saved (only my saved posts).
 */
export const fetchPosts = async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.destination && filters.destination.length) params.set('destination', filters.destination.join(','));
    if (filters.rating && filters.rating.length) params.set('rating', filters.rating.join(','));
    if (filters.q) params.set('q', filters.q);
    if (filters.sort) params.set('sort', filters.sort);
    if (filters.username) params.set('username', filters.username);
    if (filters.saved) params.set('saved', 'true');
    const res = await fetch(`${API_HOST}/posts?${params}`);
    if (!res.ok) throw new Error('Could not load posts');
    return res.json();
};

/** A traveller's public details and totals: {user, stats}, or null if nobody has that name. */
export const fetchTraveller = async (username) => {
    const res = await fetch(`${API_HOST}/user/${encodeURIComponent(username)}`);
    if (!res.ok) throw new Error('Could not load this traveller');
    const { user, stats } = await res.json();
    return user ? { user, stats } : null;
};

/** Add a comment as the signed-in user. Resolves to the saved comment. */
export const addComment = async (postId, content) => {
    const res = await fetch(`${API_HOST}/posts/${postId}`, { method: 'POST', ...json({ content }) });
    if (!res.ok) throw Object.assign(new Error('Could not add comment'), { status: res.status });
    return (await res.json()).comment;
};

/** Like (liked=true) or unlike. Resolves to {likes, likedByMe}. */
export const setLiked = async (postId, liked) => {
    const res = await fetch(`${API_HOST}/posts/${postId}/like`, { method: 'PUT', ...json({ liked }) });
    if (!res.ok) throw Object.assign(new Error('Could not update like'), { status: res.status });
    return res.json();
};

/** Save a post for later (saved=true) or take it off the list. Resolves to {savedByMe}. */
export const setSaved = async (postId, saved) => {
    const res = await fetch(`${API_HOST}/posts/${postId}/save`, { method: 'PUT', ...json({ saved }) });
    if (!res.ok) throw Object.assign(new Error('Could not update saved posts'), { status: res.status });
    return res.json();
};

export const deletePost = async (postId) => {
    const res = await fetch(`${API_HOST}/posts/${postId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Could not delete post');
};
