import React from 'react';
import { Link } from 'react-router-dom';
import './styles.css';
import NavBar from '../components/navBar/navBar.component';
import { Footer } from '../components/footer/footer.component';
import Post from '../CreatePost/Post';
import { fetchPosts } from '../actions/post';

/** Groups posts by destination, the place with the most saved posts first. */
export const byDestination = (posts) => {
    const groups = new Map();
    for (const p of posts) groups.set(p.destination, [...(groups.get(p.destination) || []), p]);
    return [...groups].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));
};

/** The signed-in user's saved posts, only visible to them. */
class SavedPage extends React.Component {
    state = { posts: null, error: '' };

    componentDidMount() {
        fetchPosts({ saved: true })
            .then((posts) => this.setState({ posts }))
            .catch(() => this.setState({ error: 'Could not load your saved posts.' }));
    }

    remove = (id) => this.setState((s) => ({ posts: s.posts.filter((p) => p._id !== id) }));

    renderPosts() {
        const { posts, error } = this.state;
        if (error) return <p className="saved-note">{error}</p>;
        if (!posts) return <p className="saved-note">Loading…</p>;
        if (posts.length === 0) {
            return (
                <p className="saved-note">
                    Nothing saved yet. Use the bookmark on any post to keep it here. <Link to="/">Browse posts</Link>
                </p>
            );
        }
        return byDestination(posts).map(([destination, group]) => (
            <section key={destination} aria-label={destination}>
                <h4 className="saved-destination">{destination} <small>{group.length} saved</small></h4>
                <div className="row">
                    {group.map((p) => (
                        <div key={p._id} className="col-lg-4 col-md-6">
                            <div className="post">
                                <Post post={p} username={this.props.user.username} onDeleted={this.remove} onUnsaved={this.remove} />
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        ));
    }

    render() {
        return (
            <div className="timeline">
                <NavBar user={this.props.user} />
                <main className="container saved-page">
                    <h3>Saved for later</h3>
                    <p className="saved-hint">Only you can see this list.</p>
                    {this.renderPosts()}
                </main>
                <Footer user={this.props.user} />
            </div>
        );
    }
}

export default SavedPage;
