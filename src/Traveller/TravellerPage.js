import React from 'react';
import { Link } from 'react-router-dom';
import { PatchCheckFill } from 'react-bootstrap-icons';
import './styles.css';
import profile from '../profile.png';
import NavBar from '../components/navBar/navBar.component';
import { Footer } from '../components/footer/footer.component';
import Post from '../CreatePost/Post';
import { fetchPosts, fetchTraveller } from '../actions/post';

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What anyone can see about one traveller: who they are and what they've posted. */
class TravellerPage extends React.Component {
    state = { traveller: undefined, posts: [], error: '' };

    componentDidMount() {
        const { username } = this.props;
        Promise.all([fetchTraveller(username), fetchPosts({ username })])
            .then(([traveller, posts]) => !this.unmounted && this.setState({ traveller, posts }))
            .catch(() => !this.unmounted && this.setState({ error: 'Could not load this page. Try again in a moment.' }));
    }

    componentWillUnmount() {
        this.unmounted = true;
    }

    // The totals come from the server, so ask again rather than work them out here.
    removePost = (id) => {
        this.setState((s) => ({ posts: s.posts.filter((p) => p._id !== id) }));
        fetchTraveller(this.props.username)
            .then((traveller) => !this.unmounted && this.setState({ traveller }))
            .catch(() => {});
    };

    renderHeader({ user, stats }) {
        const joined = new Date(user.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        return (
            <header className="traveller-header">
                <img className="traveller-photo" src={profile} alt="" />
                <div>
                    <h3>
                        {user.firstName || `@${user.username}`}
                        {user.verified && <PatchCheckFill className="traveller-verified" role="img" aria-label="Verified" />}
                    </h3>
                    <p className="traveller-muted">@{user.username} · Joined {joined}</p>
                    {user.description && <p>{user.description}</p>}
                    {stats.posts > 0 && (
                        <p className="traveller-totals">
                            <span>{count(stats.posts, 'post')}</span>
                            <span>{count(stats.likes, 'like')}</span>
                            <span>{stats.averageRating.toFixed(1)} ★ average</span>
                            <span>{stats.destinations.join(', ')}</span>
                        </p>
                    )}
                </div>
            </header>
        );
    }

    renderBody() {
        const { traveller, posts, error } = this.state;
        if (error) return <p className="traveller-muted">{error}</p>;
        if (traveller === undefined) return <p className="traveller-muted">Loading…</p>;
        if (traveller === null) {
            return <p className="traveller-muted">Nobody here goes by @{this.props.username}. <Link to="/">Browse posts</Link></p>;
        }
        return (
            <>
                {this.renderHeader(traveller)}
                {posts.length === 0 && <p className="traveller-muted">No posts yet.</p>}
                <div className="row">
                    {posts.map((p) => (
                        <div key={p._id} className="col-md-4 col-sm-6">
                            <div className="post">
                                <Post post={p} username={this.props.user ? this.props.user.username : ''} onDeleted={this.removePost} />
                            </div>
                        </div>
                    ))}
                </div>
            </>
        );
    }

    render() {
        return (
            <div className="timeline">
                <NavBar user={this.props.user} />
                <main className="container traveller-page">{this.renderBody()}</main>
                <Footer user={this.props.user} />
            </div>
        );
    }
}

export default TravellerPage;
