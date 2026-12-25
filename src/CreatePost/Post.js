import React from 'react';
import './styles.css';
import { ChatLeftFill, HeartFill, X, ArrowsAngleExpand, Heart, Trash, Bookmark, BookmarkFill } from 'react-bootstrap-icons';
import Button from 'react-bootstrap/Button';
import Modal from 'react-bootstrap/Modal';
import { FormControl } from 'react-bootstrap';
import { Link, withRouter } from 'react-router-dom';
import { addComment, setLiked, setSaved, deletePost } from '../actions/post';

const stars = (n) => '★'.repeat(n) + '✰'.repeat(5 - n);

/** "3 days ago" style label for a date. */
export const timeAgo = (date, now = Date.now()) => {
    const s = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
    const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    for (const [name, secs] of units) {
        const n = Math.floor(s / secs);
        if (n >= 1) return `${n} ${name}${n > 1 ? 's' : ''} ago`;
    }
    return 'just now';
};

class Post extends React.Component {
    state = {
        expand: false,
        likes: this.props.post.likes,
        liked: Boolean(this.props.post.likedByMe),
        saved: Boolean(this.props.post.savedByMe),
        comments: this.props.post.comments,
        comment: '',
        error: '',
    };

    requireSignIn() {
        if (this.props.username) return true;
        this.props.history.push('/Login');
        return false;
    }

    likeClicked = async () => {
        if (!this.requireSignIn()) return;
        const liked = !this.state.liked;
        // Optimistic update, then take the server's count.
        this.setState((s) => ({ liked, likes: s.likes + (liked ? 1 : -1) }));
        try {
            const res = await setLiked(this.props.post._id, liked);
            this.setState({ liked: res.likedByMe, likes: res.likes });
        } catch (e) {
            this.setState((s) => ({ liked: !liked, likes: s.likes + (liked ? -1 : 1), error: 'Could not save your like.' }));
        }
    };

    saveClicked = async () => {
        if (this.saving || !this.requireSignIn()) return;
        const saved = !this.state.saved;
        this.saving = true;
        this.setState({ saved, error: '' });
        try {
            await setSaved(this.props.post._id, saved);
            if (!saved && this.props.onUnsaved) this.props.onUnsaved(this.props.post._id);
        } catch (e) {
            this.setState({ saved: !saved, error: 'Could not update your saved posts.' });
        } finally {
            this.saving = false;
        }
    };

    leaveComment = async (event) => {
        if (event) event.preventDefault();
        const content = this.state.comment.trim();
        if (!content || !this.requireSignIn()) return;
        try {
            const saved = await addComment(this.props.post._id, content);
            this.setState((s) => ({ comments: [...s.comments, saved], comment: '', error: '' }));
        } catch (e) {
            this.setState({ error: 'Could not post your comment.' });
        }
    };

    delete = async () => {
        if (!window.confirm('Delete this post?')) return;
        try {
            await deletePost(this.props.post._id);
            if (this.props.onDeleted) this.props.onDeleted(this.props.post._id);
        } catch (e) {
            this.setState({ error: 'Could not delete the post.' });
        }
    };

    likeButton(id) {
        return (
            <Button id={id} variant="outline-info" onClick={this.likeClicked} aria-pressed={this.state.liked}
                aria-label={this.state.liked ? 'Unlike' : 'Like'}>
                {this.state.likes} {this.state.liked ? <HeartFill /> : <Heart />}
            </Button>
        );
    }

    saveButton() {
        const label = this.state.saved ? 'Remove from saved' : 'Save for later';
        return (
            <button type="button" className="saveButton" onClick={this.saveClicked} aria-pressed={this.state.saved}
                aria-label={label} title={label}>
                {this.state.saved ? <BookmarkFill /> : <Bookmark />}
            </button>
        );
    }

    close = () => this.setState({ expand: false });

    /** The post opened up, with its comments. */
    dialog() {
        const post = this.props.post;
        return (
            <Modal show={this.state.expand} onHide={this.close} centered dialogClassName="postDialog" contentClassName="postObject2"
                aria-label={`Post by ${post.username} about ${post.sightseeingLocation || post.destination}`}>
                <Button id="exit" variant="outline-info" onClick={this.close} aria-label="Close"><X /></Button>
                <div className="postleft">
                    <img id="postObjectImage" alt={`${post.sightseeingLocation || post.destination}`} src={post.image_url} />
                    {this.saveButton()}
                    <div id="info">
                        <Link id="user" onClick={this.close} to={`/u/${post.username}`}>@{post.username}</Link>
                        {this.likeButton('like')}
                        <span id="dest"><strong> {post.destination} </strong></span>
                        <span id="location"> {post.sightseeingLocation} </span> <br />
                    </div>
                    <p id="caption">{post.caption}</p>
                    <span className="rating2" aria-label={`${post.rating} out of 5`}> {stars(post.rating)} </span>
                    <small className="post-date">{timeAgo(post.createdAt)}</small>
                </div>
                <div className="commentSection">
                    <div className="comments">
                        {this.state.comments.length === 0 && <p className="no-comments">No comments yet.</p>}
                        {this.state.comments.map((c) => (
                            <div key={c._id} className="comment">
                                <img alt="" className="pp" src="/images/profile.png" />
                                <Link className="commentEl1" onClick={this.close} to={`/u/${c.username}`}> {c.username} </Link>
                                <span className="commentEl2">{c.content}</span>
                            </div>
                        ))}
                    </div>
                    {this.state.error && <p className="post-error">{this.state.error}</p>}
                    <form id="leaveComment" onSubmit={this.leaveComment}>
                        <FormControl type="text" maxLength={500} aria-label="Comment"
                            placeholder={this.props.username ? 'Type your comment here' : 'Sign in to comment'}
                            id="commentBox" value={this.state.comment} onChange={(e) => this.setState({ comment: e.target.value })} />
                        <Button type="submit" variant="light" id="send" aria-label="Send comment"><ChatLeftFill /></Button>
                    </form>
                </div>
            </Modal>
        );
    }

    render() {
        const post = this.props.post;
        const mine = this.props.username && this.props.username === post.username;
        return (
            <div className="postObject">
                <img className="postImage" alt={`${post.sightseeingLocation || post.destination}`} src={post.image_url} />
                <div className="infoContainer">
                    <Link id="user2" to={`/u/${post.username}`}>@{post.username}</Link>
                    <small className="post-date"> · {timeAgo(post.createdAt)}</small><br />
                    {this.likeButton('like2')}
                    <span id="dest2"><strong> {post.destination} </strong></span>
                    <span id="location2"> {post.sightseeingLocation} </span>
                </div>
                <div className="captionContainer">
                    <p id="caption2">{post.caption}</p>
                    <span className="rating2" aria-label={`${post.rating} out of 5`}> {stars(post.rating)} </span>
                </div>
                {this.saveButton()}
                <button id="expand" onClick={() => this.setState({ expand: true })} aria-label="Expand post"><ArrowsAngleExpand /></button>
                <Button id="commentButton" variant="light" onClick={() => this.setState({ expand: true })} aria-label="Comments">
                    <ChatLeftFill /> {this.state.comments.length || ''}
                </Button>
                {mine && <Button className="deleteButton" variant="light" onClick={this.delete} aria-label="Delete post"><Trash /></Button>}
                {this.state.error && <p className="post-error">{this.state.error}</p>}
                {this.dialog()}
            </div>
        );
    }
}

export default withRouter(Post);
