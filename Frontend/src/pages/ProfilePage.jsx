import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../components/AuthContext';
import { updateProfile, getAllUsers, updateUserRole } from '../services/authService';
import { extractErrorMessage } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';

const ProfilePage = () => {
  const { user, isAdmin, updateUserState } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Admin user management state
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    setName(user?.name || '');
  }, [user]);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const data = await getAllUsers();
      setUsers(data.users || []);
    } catch {
      // Ignore quietly if unauthorized
    } finally {
      setLoadingUsers(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = { name: name.trim() };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const data = await updateProfile(payload);
      updateUserState(data.user);
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const handleRoleToggle = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setError('');
    setSuccess('');
    try {
      await updateUserRole(targetUser._id, nextRole);
      setSuccess(`Updated ${targetUser.name}'s role to ${nextRole}.`);
      loadUsers();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update user role.'));
    }
  };

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h2 className="page-heading">Account Profile</h2>
          <p className="page-subheading">Manage your profile information and security credentials.</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" role="status">
          {success}
        </div>
      )}

      <div className="two-col-grid">
        <div className="card">
          <div className="card-header">
            <h3>Profile Overview</h3>
            <span className={`badge ${isAdmin ? 'badge-positive' : 'badge-neutral'}`}>
              {user?.role === 'admin' ? 'Admin' : 'User'}
            </span>
          </div>
          <div className="profile-meta-list">
            <div className="profile-meta-row">
              <span>Full Name</span>
              <strong>{user?.name}</strong>
            </div>
            <div className="profile-meta-row">
              <span>Email Address</span>
              <strong>{user?.email}</strong>
            </div>
            <div className="profile-meta-row">
              <span>Role</span>
              <strong>{user?.role}</strong>
            </div>
            <div className="profile-meta-row">
              <span>Member Since</span>
              <strong>
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
              </strong>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Update Profile &amp; Password</h3>
          </div>
          <form onSubmit={handleProfileSave} className="stack-form">
            <div className="form-group">
              <label htmlFor="profile-name">Full Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="current-password">Current Password (only to change password)</label>
              <input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
              />
            </div>

            <div className="form-group">
              <label htmlFor="new-password">New Password (optional)</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>
      </div>

      {isAdmin && (
        <div className="card" style={{ marginTop: '1.5rem' }}>
          <div className="card-header">
            <h3>Admin: User Management</h3>
          </div>
          {loadingUsers ? (
            <LoadingSpinner label="Loading users..." />
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="font-medium">{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-positive' : 'badge-neutral'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td>
                        {u._id !== user?._id ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleRoleToggle(u)}
                          >
                            Make {u.role === 'admin' ? 'User' : 'Admin'}
                          </button>
                        ) : (
                          <span className="muted-tag">Current User</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ProfilePage;

