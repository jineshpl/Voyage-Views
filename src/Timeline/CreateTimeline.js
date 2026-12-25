import React from 'react';
import './styles.css';
import Post from '../CreatePost/Post';
import { fetchPosts } from '../actions/post';

/** The grid of posts, fetched from the API whenever the filters change. */
class CreateTimeline extends React.Component {
    state = { posts: null, error: '' };

    componentDidMount() {
        this.load();
    }

    componentDidUpdate(prev) {
        const keys = ['destination', 'rating', 'q', 'sort'];
        if (keys.some((k) => JSON.stringify(prev[k]) !== JSON.stringify(this.props[k]))) {
            clearTimeout(this.timer);
            // Debounce typing in the search box.
            this.timer = setTimeout(() => this.load(), prev.q !== this.props.q ? 250 : 0);
        }
    }

    componentWillUnmount() {
        clearTimeout(this.timer);
        this.unmounted = true;
    }

    async load() {
        const { destination, rating, q, sort } = this.props;
        const request = (this.request || 0) + 1;
        this.request = request;
        try {
            const posts = await fetchPosts({ destination, rating, q, sort });
            if (!this.unmounted && request === this.request) this.setState({ posts, error: '' });
        } catch (e) {
            if (!this.unmounted) this.setState({ error: 'Could not load posts. Is the server running?' });
        }
    }

    removePost = (id) => this.setState((s) => ({ posts: s.posts.filter((p) => p._id !== id) }));

    render() {
        if (this.state.error) return <div className="noDest">{this.state.error}</div>;
        if (!this.state.posts) return <div className="noDest">Loading…</div>;
        if (this.state.posts.length === 0) return <div className="noDest">There are no posts for your current selection.</div>;
        return this.state.posts.map((p) => (
            <div key={p._id} className="col-lg-4 col-md-6">
                <div className="post">
                    <Post post={p} username={this.props.username} onDeleted={this.removePost} />
                </div>
            </div>
        ));
    }
}

export default CreateTimeline;
