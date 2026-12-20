import React from 'react';
import './styles.css';
import NavBar from '../components/navBar/navBar.component';
import { Footer } from '../components/footer/footer.component';
import { withRouter } from 'react-router-dom';
import { createPost, suggestSpot } from '../actions/createPost';
import { fetchDestinations } from '../actions/destination';

const SUGGEST = '__suggest__';

class CreatePost extends React.Component {
    state = {
        destinations: [],
        destination: '',
        rating: '',
        sightseeingLocation: '',
        suggestion: '',
        suggestionNote: '',
        preview: null,
        validated: false,
        submitting: false,
        error: '',
    };

    componentDidMount() {
        fetchDestinations()
            .then((destinations) => this.setState({ destinations }))
            .catch(() => this.setState({ error: 'Could not load destinations.' }));
    }

    componentWillUnmount() {
        if (this.state.preview) URL.revokeObjectURL(this.state.preview);
    }

    handleChange = (event) => {
        const { name, value } = event.target;
        this.setState(name === 'destination' ? { destination: value, sightseeingLocation: '' } : { [name]: value });
    };

    selectImage = (event) => {
        const file = event.target.files[0];
        if (this.state.preview) URL.revokeObjectURL(this.state.preview);
        this.setState({ preview: file ? URL.createObjectURL(file) : null });
    };

    sendSuggestion = async () => {
        const dest = this.state.destinations.find((d) => d.location === this.state.destination);
        const name = this.state.suggestion.trim();
        if (!dest || !name) return;
        try {
            const result = await suggestSpot(dest._id, name);
            this.setState({
                suggestion: '',
                sightseeingLocation: '',
                suggestionNote: result === 'pending'
                    ? `Thanks! "${name}" will appear once an admin approves it.`
                    : `"${name}" added.`,
            });
        } catch (e) {
            this.setState({ suggestionNote: e.message });
        }
    };

    submit = async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        this.setState({ validated: true, error: '' });
        if (!form.checkValidity()) return;
        this.setState({ submitting: true });
        try {
            await createPost(form);
            this.props.history.push('/');
        } catch (e) {
            this.setState({ error: e.message, submitting: false });
        }
    };

    render() {
        const dest = this.state.destinations.find((d) => d.location === this.state.destination);
        const spots = dest ? dest.sightSeeingLocations : [];
        return (
            <div className="body">
                <NavBar user={this.props.user} />
                <div className="createPost">
                    <form className={this.state.validated ? 'was-validated' : 'needs-validation'} onSubmit={this.submit} noValidate>
                        <h3 className="createPostTitle">Create New Post</h3>
                        <div className="row">
                            <div className="col-md-5">
                                <div className="form-group p-3">
                                    <label htmlFor="image"><strong>Photo</strong></label>
                                    <input id="image" onChange={this.selectImage} name="image" type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif" className="form-control m-2 p-2" required />
                                    <div className="invalid-feedback">Please choose a photo (JPEG, PNG, WebP or GIF, up to 8 MB).</div>
                                    {this.state.preview && <img className="postimg" alt="Preview of your upload" src={this.state.preview} />}
                                </div>
                            </div>
                            <div className="col-md-7">
                                <div className="form-group p-2">
                                    <label htmlFor="destination"><strong>Destination</strong></label>
                                    <select id="destination" className="form-select m-2 p-2" name="destination" value={this.state.destination} onChange={this.handleChange} required>
                                        <option disabled value="">Choose…</option>
                                        {this.state.destinations.map((d) => <option key={d._id}>{d.location}</option>)}
                                    </select>
                                    <div className="invalid-feedback">Please pick a destination.</div>
                                </div>
                                <div className="form-group p-2">
                                    <label htmlFor="rating"><strong>Rating</strong></label>
                                    <select id="rating" className="form-select m-2 p-2" name="rating" value={this.state.rating} onChange={this.handleChange} required>
                                        <option disabled value="">Choose…</option>
                                        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}
                                    </select>
                                    <div className="invalid-feedback">Please choose a rating.</div>
                                </div>
                                <div className="form-group p-2">
                                    <label htmlFor="spot"><strong>Sightseeing spot (optional)</strong></label>
                                    <select id="spot" className="form-select m-2 p-2" name="sightseeingLocation" value={this.state.sightseeingLocation}
                                        onChange={this.handleChange} disabled={!dest}>
                                        <option value="">None</option>
                                        {spots.map((s) => <option key={s}>{s}</option>)}
                                        <option value={SUGGEST}>Suggest a new spot…</option>
                                    </select>
                                </div>
                                {this.state.sightseeingLocation === SUGGEST && (
                                    <div className="form-group p-2 d-flex">
                                        <input className="form-control m-2 p-2" maxLength={80} placeholder={`A spot in ${this.state.destination}`}
                                            value={this.state.suggestion} onChange={(e) => this.setState({ suggestion: e.target.value })} aria-label="New sightseeing spot" />
                                        <button type="button" className="btn btn-outline-primary m-2" onClick={this.sendSuggestion}>Suggest</button>
                                    </div>
                                )}
                                {this.state.suggestionNote && <p className="px-3 text-muted">{this.state.suggestionNote}</p>}
                                <div className="form-group p-2 pt-3">
                                    <label htmlFor="caption"><strong>Caption</strong></label>
                                    <textarea id="caption" name="caption" maxLength={1000} className="form-control caption m-2 p-2" rows="5" placeholder="What should other travellers know?" />
                                </div>
                                {this.state.error && <div className="alert alert-danger m-2">{this.state.error}</div>}
                                <button type="submit" className="postButton btn btn-primary" disabled={this.state.submitting}>
                                    {this.state.submitting ? 'Posting…' : 'Post'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
                <Footer user={this.props.user} />
            </div>
        );
    }
}

export default withRouter(CreatePost);
