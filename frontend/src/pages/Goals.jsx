import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Goals.css';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV
  ? 'http://localhost:4000'
  : 'https://expense-tracker-backend-1ttg.onrender.com');

const getDaysLeft = (deadline) => {
  if (!deadline) return null;
  const end = new Date(`${deadline}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((end - today) / (1000 * 60 * 60 * 24));
};

const formatCurrency = (amount) => Number(amount || 0).toLocaleString('en-IN');

const readApiResponse = async (response) => {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const body = await response.text();
    if (body.trimStart().startsWith('<')) {
      throw new Error('The Goals API returned a web page instead of JSON. Start the updated backend and check that VITE_API_URL points to it.');
    }
    throw new Error(body || 'The Goals API returned an unexpected response.');
  }
  return response.json();
};

const Goals = ({ socket }) => {
  const [activeGoals, setActiveGoals] = useState([]);
  const [completedGoals, setCompletedGoals] = useState([]);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [goalToDelete, setGoalToDelete] = useState(null);
  const [contributionGoalId, setContributionGoalId] = useState(null);
  const [contributionAmount, setContributionAmount] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const [user] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });

  const fetchGoals = useCallback(async () => {
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_BASE}/goals`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await readApiResponse(response);
    if (!response.ok) throw new Error(data.message || 'Could not load goals.');
    setActiveGoals(data.activeGoals || []);
    setCompletedGoals(data.completedGoals || []);
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    setIsLoading(true);
    fetchGoals()
      .catch((loadError) => setError(loadError.message))
      .finally(() => setIsLoading(false));
  }, [fetchGoals, navigate, user]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleConnect = () => setIsRealtimeConnected(true);
    const handleDisconnect = () => setIsRealtimeConnected(false);
    const handleGoalUpdate = () => {
      fetchGoals().catch((loadError) => setError(loadError.message));
    };
    setIsRealtimeConnected(socket.connected);
    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('goal:updated', handleGoalUpdate);
    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('goal:updated', handleGoalUpdate);
    };
  }, [fetchGoals, socket]);

  const request = async (url, method, body) => {
    const token = localStorage.getItem('token');
    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await readApiResponse(response);
    if (!response.ok) throw new Error(data.message || 'The goal could not be saved.');
    return data;
  };

  const resetForm = () => {
    setName('');
    setTargetAmount('');
    setSavedAmount('');
    setDeadline('');
    setIsEditing(false);
    setEditingId(null);
  };

  const handleSaveGoal = async (event) => {
    event.preventDefault();
    const target = Number(targetAmount);
    const saved = Number(savedAmount || 0);
    if (!name.trim() || !Number.isFinite(target) || target <= 0 || (!isEditing && (saved < 0 || saved > target))) {
      setError('Enter a goal name and valid amounts. Saved so far cannot exceed the target.');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      const body = { name: name.trim(), targetAmount: target, deadline };
      if (!isEditing) body.savedAmount = saved;
      const url = isEditing ? `${API_BASE}/goals/${editingId}` : `${API_BASE}/goals`;
      await request(url, isEditing ? 'PUT' : 'POST', body);
      resetForm();
      await fetchGoals();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (goal) => {
    setName(goal.name);
    setTargetAmount(String(goal.targetAmount));
    setSavedAmount(String(goal.savedAmount));
    setDeadline(goal.deadline || '');
    setIsEditing(true);
    setEditingId(goal._id);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (goalId) => {
    setIsSaving(true);
    setError('');
    try {
      await request(`${API_BASE}/goals/${goalId}`, 'DELETE');
      setGoalToDelete(null);
      await fetchGoals();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleContribution = async (event, goal) => {
    event.preventDefault();
    const amount = Number(contributionAmount);
    const remaining = goal.targetAmount - goal.savedAmount;
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      setError(`Enter an amount between ₹0.01 and ₹${formatCurrency(remaining)}.`);
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      await request(`${API_BASE}/goals/${goal._id}/contributions`, 'POST', { amount });
      setContributionGoalId(null);
      setContributionAmount('');
      await fetchGoals();
    } catch (contributionError) {
      setError(contributionError.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="goals-wrapper">
      <section className="goals-form-card">
        <div className="goals-form-heading">
          <div>
            <p className="goals-eyebrow">{isEditing ? 'UPDATE YOUR PLAN' : 'MAKE IT HAPPEN'}</p>
            <h3>{isEditing ? 'Edit Goal' : 'Create a savings goal'}</h3>
          </div>
          <span className={`goals-live-status ${isRealtimeConnected ? 'is-connected' : ''}`}>
            <i /> {isRealtimeConnected ? 'Live sync on' : 'Connecting live sync…'}
          </span>
        </div>
        <form className="goals-form-row" onSubmit={handleSaveGoal}>
          <input
            type="text"
            placeholder="Goal name (e.g. Cricket bat)"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={80}
            required
          />
          <input
            type="number"
            placeholder="Target amount (₹)"
            value={targetAmount}
            onChange={event => setTargetAmount(event.target.value)}
            min="0.01"
            step="0.01"
            required
          />
          {!isEditing && (
            <input
              type="number"
              placeholder="Already saved (₹)"
              value={savedAmount}
              onChange={event => setSavedAmount(event.target.value)}
              min="0"
              step="0.01"
            />
          )}
          <input
            type="date"
            aria-label="Goal deadline (optional)"
            value={deadline}
            onChange={event => setDeadline(event.target.value)}
          />
          <button className="primary-btn" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : isEditing ? 'Update Goal' : 'Add Goal'}
          </button>
          {isEditing && (
            <button className="cancel-btn" type="button" onClick={resetForm}>
              Cancel
            </button>
          )}
        </form>
        {error && <p className="goals-error" role="alert">{error}</p>}
      </section>

      <section className="goals-section">
        <div className="goals-section-heading">
          <div>
            <p className="goals-eyebrow">KEEP MOVING FORWARD</p>
            <h3>Active goals <span>{activeGoals.length}</span></h3>
          </div>
          {activeGoals.length > 0 && <p>Every contribution brings you closer.</p>}
        </div>

        {isLoading ? (
          <p className="goals-empty">Loading your goals…</p>
        ) : activeGoals.length === 0 ? (
          <p className="goals-empty">No active goals yet. Create one above to get started!</p>
        ) : (
          <div className="goals-list">
            {activeGoals.map(goal => {
              const progress = goal.targetAmount
                ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                : 0;
              const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
              const daysLeft = getDaysLeft(goal.deadline);
              return (
                <article key={goal._id} className="goal-card">
                  <div className="goal-top">
                    <div>
                      <p className="goal-card-label">SAVING FOR</p>
                      <h4 className="goal-name">{goal.name}</h4>
                    </div>
                    {goal.deadline && (
                      <span className={`goal-deadline-badge ${daysLeft < 0 ? 'overdue' : daysLeft <= 7 ? 'due-soon' : ''}`}>
                        {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Due today' : 'Overdue'}
                      </span>
                    )}
                  </div>
                  <div className="goal-progress-track">
                    <div className="goal-progress-fill" style={{ width: `${progress}%` }} />
                  </div>
                  <div className="goal-progress-summary">
                    <span>{progress}% complete</span>
                    <span>₹{formatCurrency(goal.savedAmount)} <i>of</i> ₹{formatCurrency(goal.targetAmount)}</span>
                  </div>
                  <p className="goal-remaining">₹{formatCurrency(remaining)} left to reach your goal</p>
                  {goal.createdAt && <p className="goal-meta">Started {new Date(goal.createdAt).toLocaleDateString('en-IN')}</p>}

                  {contributionGoalId === goal._id ? (
                    <form className="goal-contribution-form" onSubmit={event => handleContribution(event, goal)}>
                      <input
                        type="number"
                        aria-label={`Contribution to ${goal.name}`}
                        placeholder={`Add savings (up to ₹${formatCurrency(remaining)})`}
                        min="0.01"
                        max={remaining}
                        step="0.01"
                        value={contributionAmount}
                        onChange={event => setContributionAmount(event.target.value)}
                        required
                      />
                      <button className="primary-btn" type="submit" disabled={isSaving}>Save</button>
                      <button className="cancel-btn" type="button" onClick={() => setContributionGoalId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <div className="goal-actions">
                      <button className="primary-btn" type="button" onClick={() => setContributionGoalId(goal._id)}>Add Savings</button>
                      <button className="edit-btn" type="button" onClick={() => handleEdit(goal)}>Edit</button>
                      <button className="delete-btn" type="button" disabled={isSaving} onClick={() => setGoalToDelete(goal)}>Delete</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="goals-history">
        <details>
          <summary>Completed goals <span>{completedGoals.length}</span></summary>
          {completedGoals.length === 0 ? (
            <p className="goals-empty">Completed goals will be saved here.</p>
          ) : (
            <div className="goals-list">
              {completedGoals.map(goal => (
                <article key={goal._id} className="goal-card goal-card--completed">
                  <div className="goal-top">
                    <div>
                      <p className="goals-eyebrow">GOAL COMPLETED</p>
                      <h4 className="goal-name">{goal.name}</h4>
                    </div>
                    <span className="goal-reached">✓ Achieved</span>
                  </div>
                  <div className="goal-progress-track">
                    <div className="goal-progress-fill complete" style={{ width: '100%' }} />
                  </div>
                  <p className="goal-history-amount">₹{formatCurrency(goal.targetAmount)} saved</p>
                  {goal.completedAt && (
                    <p className="goal-meta">Completed {new Date(goal.completedAt).toLocaleDateString('en-IN')}</p>
                  )}
                </article>
              ))}
            </div>
          )}
        </details>
      </section>

      {goalToDelete && (
        <div className="goal-delete-overlay">
          <section
            className="goal-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="goal-delete-title"
            aria-describedby="goal-delete-description"
          >
            <span className="goal-delete-icon" aria-hidden="true">!</span>
            <h3 id="goal-delete-title">Delete this goal?</h3>
            <p id="goal-delete-description">
              <strong>{goalToDelete.name}</strong> will be permanently removed. This action cannot be undone.
            </p>
            <div className="goal-delete-actions">
              <button type="button" className="cancel-btn" onClick={() => setGoalToDelete(null)}>
                Keep goal
              </button>
              <button
                type="button"
                className="goal-delete-confirm"
                disabled={isSaving}
                onClick={() => handleDelete(goalToDelete._id)}
              >
                {isSaving ? 'Deleting…' : 'Delete goal'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default Goals;
