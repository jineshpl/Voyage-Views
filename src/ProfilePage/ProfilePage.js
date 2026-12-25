import React from 'react';
import { Link } from 'react-router-dom';
import { StarFill } from 'react-bootstrap-icons';
import NavBar from '../components/navBar/navBar.component';
import './styles.css';
import profile from '../profile.png';
import Post from '../CreatePost/Post';
import {Footer} from '../components/footer/footer.component';
import { fetchPosts } from '../actions/post';

class ProfilePage extends React.Component {
    render(){
        return(
            <div>
                <div className="profileDiv">
                    <NavBar  user={this.props.user}/>
                        <div className="card flex-row flex-rap profileInfo mt-5">
                            <div className="card-header header">
                                <img className="profileImage"  alt="Profile" src={ profile }/>
                            </div>
                            <div className="card-body">
                                <div className="row">
                                    <div className="col-sm-10 text-white">
                                        <h2 className="card-title name text-white">My name is: {this.props.user.firstName + " " + this.props.user.lastName}</h2>
                                        <h6 className="text-white mt-5"> My username is: @{this.props.user.username} {this.props.user.verified ? <StarFill aria-label="Verified" /> : <small>(Getting Verified Soon)</small>}</h6>
                                    </div>
                                </div>
                                <div className="description">
                                    <h5 className="text-white">A little about myself:</h5>
                                    <p className="card-text text-white">{this.props.user.description}</p>
                                    <Link className="text-white" to={`/u/${this.props.user.username}`}>See what others see</Link>
                                </div>
                            </div>
                        </div>
                        <div className="row posts">
                            <CreateUserPosts user={this.props.user}/>
                        </div>
                </div>
            <Footer user={this.props.user}/>
            </div>
        )
    }
}

/** The signed-in user's own posts (the page used to list everyone's). */
class CreateUserPosts extends React.Component {
    state = { posts: null };

    componentDidMount() {
        fetchPosts({ username: this.props.user.username })
            .then((posts) => this.setState({ posts }))
            .catch(() => this.setState({ posts: [] }));
    }

    removePost = (id) => this.setState((s) => ({ posts: s.posts.filter((p) => p._id !== id) }));

    render() {
        if (!this.state.posts) return null;
        if (this.state.posts.length === 0) return <p className="text-center text-white w-100">No posts yet.</p>;
        return this.state.posts.map((p) => (
            <div key={p._id} className="col-md-4 col-sm-6">
                <div className="post">
                    <Post post={p} username={this.props.user.username} onDeleted={this.removePost} />
                </div>
            </div>
        ));
    }
}

export {ProfilePage as default};
