import React from 'react';
import './AdminVerifyUser.style.css';
import NavBar from '../../components/navBar/navBar.component';
import { fetchPosts } from '../../actions/post';

const patchUser = async (id, body) => {
    const res = await fetch(`/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
        headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error('Update failed');
    return (await res.json()).user;
};

/** Admin: users who asked to be verified, with their post counts. */
class AdminVerifyUser extends React.Component {
    state = { users: null, counts: {}, error: '' };

    async componentDidMount() {
        try {
            const res = await fetch('/users');
            if (res.status === 401 || res.status === 403) throw new Error('Sign in as an admin to see this page.');
            const users = await res.json();
            const posts = await fetchPosts();
            const counts = posts.reduce((acc, p) => ({ ...acc, [p.username]: (acc[p.username] || 0) + 1 }), {});
            this.setState({ users, counts });
        } catch (e) {
            this.setState({ error: e.message });
        }
    }

    decide = async (user, verified) => {
        try {
            const updated = await patchUser(user._id, verified ? { verified: true } : { verificationRequested: false });
            this.setState((s) => ({ users: s.users.map((u) => (u._id === updated._id ? updated : u)) }));
        } catch (e) {
            this.setState({ error: e.message });
        }
    };

    render() {
        const pending = (this.state.users || []).filter((u) => u.verificationRequested && !u.verified);
        return (
            <div>
                <NavBar user={this.props.user} />
                <div className="admin-verify-page">
                    <div className="container">
                        <h3>Verify Users</h3>
                        {this.state.error && <div className="alert alert-warning">{this.state.error}</div>}
                        {this.state.users && pending.length === 0 && <p>No one is waiting for verification.</p>}
                        {pending.length > 0 && (
                            <table className="table table-striped verify-table">
                                <thead className="table-dark">
                                    <tr><th scope="col">Username</th><th scope="col">Name</th><th scope="col">Posts</th><th scope="col"></th></tr>
                                </thead>
                                <tbody>
                                    {pending.map((u) => (
                                        <tr key={u._id}>
                                            <td>@{u.username}</td>
                                            <td>{[u.firstName, u.lastName].filter(Boolean).join(' ')}</td>
                                            <td>{this.state.counts[u.username] || 0}</td>
                                            <td>
                                                <div className="btn-group approval-btn-group" role="group">
                                                    <button className="btn btn-sm btn-success approval-btn" onClick={() => this.decide(u, true)}>Verify</button>
                                                    <button className="btn btn-sm btn-danger approval-btn" onClick={() => this.decide(u, false)}>Reject</button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        );
    }
}

export default AdminVerifyUser;
