import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './Settings.css';
import ConfirmDialog from '../components/ConfirmDialog';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : 'https://expense-tracker-backend-1ttg.onrender.com');

const Settings = () => {
  const navigate = useNavigate();

  const userData = localStorage.getItem('user');
  const user = userData ? JSON.parse(userData) : null;
  const token = localStorage.getItem('token');

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profilePictureUrl, setProfilePictureUrl] = useState(user?.profilePicture || '');
  const [profilePictureLoading, setProfilePictureLoading] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [passwordMsg, setPasswordMsg] = useState('');
  const [prefMsg, setPrefMsg] = useState('');
  const [notifications, setNotifications] = useState(true);
  const [currency, setCurrency] = useState('INR');
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [theme, setTheme] = useState('auto');
  const [compactView, setCompactView] = useState(false);
  const [autoBackup, setAutoBackup] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showClearGoalsConfirm, setShowClearGoalsConfirm] = useState(false);
  const [clearGoalsMessage, setClearGoalsMessage] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [prefLoading, setPrefLoading] = useState(false);
  const profilePictureInputRef = useRef(null);
  const profilePictureObjectUrlRef = useRef(null);

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    const fetchProfilePicture = async () => {
      try {
        const res = await fetch(`${API_BASE}/users/profile-picture`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.status === 404) return;
        if (!res.ok) throw new Error('Failed to load profile picture.');

        const imageUrl = URL.createObjectURL(await res.blob());
        if (!active) {
          URL.revokeObjectURL(imageUrl);
          return;
        }

        objectUrl = imageUrl;
        if (profilePictureObjectUrlRef.current) {
          URL.revokeObjectURL(profilePictureObjectUrlRef.current);
        }
        profilePictureObjectUrlRef.current = imageUrl;
        setProfilePictureUrl(imageUrl);
      } catch (error) {
        console.error('Failed to load profile picture:', error);
      }
    };

    if (user?._id && token) fetchProfilePicture();
    return () => {
      active = false;
      if (objectUrl && profilePictureObjectUrlRef.current === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        profilePictureObjectUrlRef.current = null;
      }
    };
  }, [user?._id, token]);

  useEffect(() => () => {
    if (profilePictureObjectUrlRef.current) {
      URL.revokeObjectURL(profilePictureObjectUrlRef.current);
    }
  }, []);

  // ── Fetch preferences from localStorage (no backend route yet)
  useEffect(() => {
    setNotifications(localStorage.getItem('notifications') !== 'false');
    setCurrency(localStorage.getItem('currency') || 'INR');
    setDateFormat(localStorage.getItem('dateFormat') || 'DD/MM/YYYY');
    setTheme(localStorage.getItem('theme') || 'auto');
    setCompactView(localStorage.getItem('compactView') === 'true');
    setAutoBackup(localStorage.getItem('autoBackup') !== 'false');
  }, []);

  // ── Fetch expenses
  useEffect(() => {
    if (!user?._id) return;
    const fetchExpenses = async () => {
      try {
        const res = await fetch(`${API_BASE}/expenses/${user._id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        setExpenses(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to fetch expenses:', err);
        setExpenses([]);
      }
    };
    fetchExpenses();
  }, []);

  const accountStats = {
    totalExpenses: expenses.length,
    totalAmount: expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    avgExpense: expenses.length
      ? expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) / expenses.length
      : 0,
    oldestExpense: expenses.length
      ? new Date(Math.min(...expenses.map(e => new Date(e.date).getTime())))
      : null,
  };

  const totalIncome = expenses.filter(e => e.type === 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalExpense = expenses.filter(e => e.type !== 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const total = totalIncome - totalExpense;

  // ── Save preferences to localStorage
  const handleSavePreferences = async () => {
    setPrefLoading(true);
    setPrefMsg('');
    const prefs = { notifications, currency, dateFormat, theme, compactView, autoBackup };

    Object.entries(prefs).forEach(([k, v]) => localStorage.setItem(k, String(v)));

    if (theme === 'dark') document.body.classList.remove('light');
    else if (theme === 'light') document.body.classList.add('light');
    else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.body.classList.toggle('light', !prefersDark);
    }

    setPrefMsg('Preferences saved!');
    setPrefLoading(false);
  };

  // ── Update profile
  const handleUpdateProfile = async () => {
    if (!name.trim()) return setProfileMsg('Name cannot be empty.');
    try {
      const res = await fetch(`${API_BASE}/users/update/${user._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name, email }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      // backend returns { user: { name, email } }
      const updatedName = updated.user?.name || name;
      const updatedEmail = updated.user?.email || email;
      localStorage.setItem('user', JSON.stringify({ ...user, name: updatedName, email: updatedEmail }));
      setProfileMsg('Profile updated successfully!');
      window.dispatchEvent(new CustomEvent('userProfileUpdated'));
    } catch {
      setProfileMsg('Failed to update profile. Please try again.');
    }
  };

  const handleProfilePictureUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProfileMsg('Choose a JPG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileMsg('Profile pictures must be 5 MB or smaller.');
      event.target.value = '';
      return;
    }

    setProfilePictureLoading(true);
    setProfileMsg('');
    try {
      const formData = new FormData();
      formData.append('profilePicture', file);
      const res = await fetch(`${API_BASE}/users/profile-picture`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to upload profile picture.');

      if (profilePictureObjectUrlRef.current) {
        URL.revokeObjectURL(profilePictureObjectUrlRef.current);
      }
      const imageUrl = URL.createObjectURL(file);
      profilePictureObjectUrlRef.current = imageUrl;
      setProfilePictureUrl(imageUrl);
      setProfileMsg('Profile picture saved successfully!');
      window.dispatchEvent(new CustomEvent('userProfileUpdated'));
    } catch (error) {
      setProfileMsg(error.message || 'Failed to upload profile picture.');
    } finally {
      setProfilePictureLoading(false);
      event.target.value = '';
    }
  };

  const handleRemoveProfilePicture = async () => {
    setProfilePictureLoading(true);
    setProfileMsg('');
    try {
      const res = await fetch(`${API_BASE}/users/profile-picture`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to remove profile picture.');

      if (profilePictureObjectUrlRef.current) {
        URL.revokeObjectURL(profilePictureObjectUrlRef.current);
        profilePictureObjectUrlRef.current = null;
      }
      setProfilePictureUrl(user?.profilePicture || '');
      setProfileMsg('Profile picture removed.');
      window.dispatchEvent(new CustomEvent('userProfileUpdated'));
    } catch (error) {
      setProfileMsg(error.message || 'Failed to remove profile picture.');
    } finally {
      setProfilePictureLoading(false);
    }
  };

  // ── Change password
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword)
      return setPasswordMsg('Please fill all password fields.');
    if (newPassword !== confirmPassword)
      return setPasswordMsg('New passwords do not match.');
    if (newPassword.length < 6)
      return setPasswordMsg('Password must be at least 6 characters.');
    try {
      const res = await fetch(`${API_BASE}/users/change-password/${user._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) return setPasswordMsg(data.message || 'Failed to change password.');
      setPasswordMsg('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setPasswordMsg('Server error. Please try again.');
    }
  };

  // ── Delete account
  const handleDeleteAccount = async () => {
    try {
      await fetch(`${API_BASE}/users/delete/${user._id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('goals');
      navigate('/login');
    } catch {
      alert('Failed to delete account. Try again.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    navigate('/login');
  };

  const handleExportData = () => {
    try {
      const goals = localStorage.getItem('goals') || '[]';
      const dataStr = JSON.stringify({ user, goals: JSON.parse(goals) }, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trackmycash_export_${user.name}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export data.');
    }
  };

  if (!user) {
    navigate('/login');
    return null;
  }

  return (
    <div className="settings-wrapper">
      <header className="settings-page-header">
        <div>
          <p className="settings-page-eyebrow">ACCOUNT CONTROL CENTER</p>
          <h1>Settings</h1>
          <p className="settings-page-description">
            Manage your profile, security, preferences, and account data.
          </p>
        </div>
        <div className="settings-signed-in">
          <span className="settings-online-indicator" />
          <span>Signed in as</span>
          <strong>{user.name}</strong>
        </div>
      </header>

      <div className="settings-content-grid">
      {/* Account Overview */}
      <section className="settings-card overview">
        <div className="settings-header">
          <h3>Account Overview</h3>
          <div className="user-avatar-large settings-avatar-image">
            {profilePictureUrl
              ? <img src={profilePictureUrl} alt={`${user.name}'s profile`} />
              : user.name?.charAt(0).toUpperCase()}
          </div>
        </div>
        <div className="account-stats">
          <div className="stat-item">
            <span className="stat-label">Total Expenses</span>
            <span className="stat-value">{accountStats.totalExpenses}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Current Balance</span>
            <span className={`stat-value ${total > 0 ? 'money-positive' : total < 0 ? 'money-negative' : ''}`}>₹{total.toLocaleString('en-IN')}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Average Expense</span>
            <span className="stat-value money-negative">₹{Math.round(accountStats.avgExpense).toLocaleString('en-IN')}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Member Since</span>
            <span className="stat-value">
              {accountStats.oldestExpense
                ? accountStats.oldestExpense.toLocaleDateString()
                : 'N/A'}
            </span>
          </div>
        </div>
      </section>

      {/* Profile Settings */}
      <section className="settings-card settings-profile">
        <h3>Profile Settings</h3>
        <div className="settings-profile-picture-control">
          <div className="settings-profile-picture-preview">
            {profilePictureUrl
              ? <img src={profilePictureUrl} alt="" />
              : user.name?.charAt(0).toUpperCase()}
          </div>
          <div className="settings-profile-picture-details">
            <strong>Profile picture</strong>
            <span>JPG, PNG, or WebP · up to 5 MB</span>
            <div className="settings-profile-picture-actions">
              <input
                ref={profilePictureInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-label="Choose a profile picture"
                className="settings-profile-picture-input"
                onChange={handleProfilePictureUpload}
              />
              <button
                className="settings-outline-btn"
                type="button"
                disabled={profilePictureLoading}
                onClick={() => profilePictureInputRef.current?.click()}
              >
                {profilePictureLoading ? 'Saving...' : profilePictureUrl ? 'Change photo' : 'Upload photo'}
              </button>
              {profilePictureUrl && (
                <button
                  className="settings-outline-btn"
                  type="button"
                  disabled={profilePictureLoading}
                  onClick={handleRemoveProfilePicture}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="settings-field">
          <label>Full Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Enter your full name"
          />
        </div>
        <div className="settings-field">
          <label>Email Address</label>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Enter your email"
          />
        </div>
        <button className="settings-btn primary" onClick={handleUpdateProfile}>
          Update Profile
        </button>
        {profileMsg && (
          <p className={`settings-msg ${profileMsg.includes('successfully') ? 'success' : 'error'}`}>
            {profileMsg}
          </p>
        )}
      </section>

      {/* Security */}
      <section className="settings-card settings-security">
        <h3>Security Settings</h3>
        <div className="settings-field">
          <label>Current Password</label>
          <input
            type="password"
            value={currentPassword}
            onChange={e => setCurrentPassword(e.target.value)}
            placeholder="Enter current password"
          />
        </div>
        <div className="settings-field">
          <label>New Password</label>
          <input
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="Enter new password (min 6 characters)"
          />
        </div>
        <div className="settings-field">
          <label>Confirm New Password</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
          />
        </div>
        <button className="settings-btn primary" onClick={handleChangePassword}>
          Change Password
        </button>
        {passwordMsg && (
          <p className={`settings-msg ${passwordMsg.includes('successfully') ? 'success' : 'error'}`}>
            {passwordMsg}
          </p>
        )}
      </section>

      {/* Preferences */}
      <section className="settings-card settings-preferences">
        <h3>Preferences</h3>

        <div className="settings-field">
          <label>Theme</label>
          <select value={theme} onChange={e => setTheme(e.target.value)}>
            <option value="auto">Auto (System)</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        <div className="settings-field">
          <label>Currency</label>
          <select value={currency} onChange={e => setCurrency(e.target.value)}>
            <option value="INR">Indian Rupee (₹)</option>
            <option value="USD">US Dollar ($)</option>
            <option value="EUR">Euro (€)</option>
            <option value="GBP">British Pound (£)</option>
          </select>
        </div>

        <div className="settings-field">
          <label>Date Format</label>
          <select value={dateFormat} onChange={e => setDateFormat(e.target.value)}>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
            <option value="MM/DD/YYYY">MM/DD/YYYY</option>
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
          </select>
        </div>

        <div className="settings-toggle">
          <div className="toggle-content">
            <span>Compact View</span>
            <p className="toggle-description">Show more items in less space</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={compactView}
              onChange={e => setCompactView(e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="settings-toggle">
          <div className="toggle-content">
            <span>Notifications</span>
            <p className="toggle-description">Receive app notifications</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={notifications}
              onChange={e => setNotifications(e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <div className="settings-toggle">
          <div className="toggle-content">
            <span>Auto Backup</span>
            <p className="toggle-description">Automatically backup data locally</p>
          </div>
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={autoBackup}
              onChange={e => setAutoBackup(e.target.checked)}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        <button
          className="settings-btn primary"
          onClick={handleSavePreferences}
          disabled={prefLoading}
        >
          {prefLoading ? 'Saving...' : 'Save Preferences'}
        </button>
        {prefMsg && (
          <p className={`settings-msg ${prefMsg.includes('saved!') ? 'success' : 'error'}`}>
            {prefMsg}
          </p>
        )}
      </section>

      {/* Data Management */}
      <section className="settings-card settings-data-management">
        <h3>Data Management</h3>
        <div className="settings-data-row">
          <div className="data-info">
            <span className="data-title">Export Data</span>
            <p className="data-description">Download all your expenses and goals as a JSON file</p>
          </div>
          <button className="settings-outline-btn" onClick={handleExportData}>
            Export Data
          </button>
        </div>
        <div className="settings-data-row">
          <div className="data-info">
            <span className="data-title">Clear Goals</span>
            <p className="data-description">Remove all saved goals from this device</p>
          </div>
          <button
            className="settings-outline-btn warning"
            onClick={() => {
              setClearGoalsMessage('');
              setShowClearGoalsConfirm(true);
            }}
          >
            Clear Goals
          </button>
          {clearGoalsMessage && (
            <p className="settings-msg success">{clearGoalsMessage}</p>
          )}
        </div>
        <div className="settings-data-row">
          <div className="data-info">
            <span className="data-title">Import Data</span>
            <p className="data-description">Import expenses and goals from a JSON file</p>
          </div>
          <input
            type="file"
            accept=".json"
            id="import-file"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (event) => {
                try {
                  const data = JSON.parse(event.target.result);
                  if (data.goals) localStorage.setItem('goals', JSON.stringify(data.goals));
                  alert('Data imported successfully!');
                } catch {
                  alert('Invalid file format.');
                }
              };
              reader.readAsText(file);
            }}
          />
          <button
            className="settings-outline-btn"
            onClick={() => document.getElementById('import-file').click()}
          >
            Import Data
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="settings-card danger settings-danger-zone">
        <h3>Danger Zone</h3>
        <div className="settings-data-row">
          <div className="data-info">
            <span className="data-title">Logout</span>
            <p className="data-description">Sign out of your account on this device</p>
          </div>
          <button className="settings-outline-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
        <div className="settings-data-row">
          <div className="data-info">
            <span className="data-title">Delete Account</span>
            <p className="data-description">Permanently delete your account and all associated data</p>
          </div>
          {!showDeleteConfirm ? (
            <button
              className="settings-outline-btn danger"
              onClick={() => setShowDeleteConfirm(true)}
            >
              Delete Account
            </button>
          ) : (
            <div className="settings-delete-confirm">
              <p className="confirm-message">Are you sure? This cannot be undone.</p>
              <div className="confirm-actions">
                <button className="settings-btn danger" onClick={handleDeleteAccount}>
                  Yes, Delete My Account
                </button>
                <button
                  className="settings-outline-btn"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      </div>

      <ConfirmDialog
        open={showClearGoalsConfirm}
        title="Clear saved goals?"
        message="This will remove saved goals from this device. This action cannot be undone."
        confirmLabel="Clear goals"
        onCancel={() => setShowClearGoalsConfirm(false)}
        onConfirm={() => {
          localStorage.removeItem('goals');
          setShowClearGoalsConfirm(false);
          setClearGoalsMessage('Goals cleared successfully.');
        }}
      />
    </div>
  );
};

export default Settings;