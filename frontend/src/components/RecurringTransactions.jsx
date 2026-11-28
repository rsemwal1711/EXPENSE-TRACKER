import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import './RecurringTransactions.css';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : 'https://expense-tracker-backend-1ttg.onrender.com');
const CATEGORIES = [
  ['salary', 'Salary'],
  ['rent', 'Rent'],
  ['bills', 'Bills'],
  ['shopping', 'Shopping'],
  ['grocery', 'Grocery'],
  ['electronics', 'Electronics'],
  ['food', 'Food'],
  ['transport', 'Transport'],
  ['entertainment', 'Entertainment'],
  ['utilities', 'Utilities'],
  ['healthcare', 'Healthcare'],
  ['education', 'Education'],
  ['subscriptions', 'Subscriptions'],
  ['investments', 'Investments'],
  ['other', 'Other'],
];

const getLocalDate = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const createEmptyForm = () => {
  const today = getLocalDate();
  return {
    title: '',
    amount: '',
    type: 'expense',
    expenseType: 'other',
    frequency: 'monthly',
    startDate: today,
    dayOfMonth: Number(today.slice(-2)),
    endDate: '',
    status: 'active',
    timeZone: getTimeZone(),
  };
};

const formatDate = (dateString) => {
  if (!dateString) return 'Not scheduled';
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const formatAmount = (amount) => `₹${Number(amount).toLocaleString('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})}`;

const RecurringTransactions = () => {
  const userData = localStorage.getItem('user');
  const user = userData ? JSON.parse(userData) : null;
  const userId = user?._id || user?.id;
  const [rules, setRules] = useState([]);
  const [generatedTransactions, setGeneratedTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [form, setForm] = useState(createEmptyForm);
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadRecurringTransactions = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/recurring-transactions`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to load recurring transactions.');
      setRules(Array.isArray(data.recurringTransactions) ? data.recurringTransactions : []);
      setGeneratedTransactions(Array.isArray(data.generatedTransactions) ? data.generatedTransactions : []);
    } catch (loadError) {
      setError(loadError.message || 'Unable to load recurring transactions.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadRecurringTransactions();
  }, [loadRecurringTransactions]);

  const openNewForm = () => {
    setEditingRule(null);
    setForm(createEmptyForm());
    setError('');
    setFormOpen(true);
  };

  const openEditForm = (rule) => {
    setEditingRule(rule);
    setForm({
      title: rule.title,
      amount: rule.amount,
      type: rule.type,
      expenseType: rule.expenseType,
      frequency: rule.frequency,
      startDate: rule.startDate,
      dayOfMonth: rule.dayOfMonth || Number(rule.startDate.slice(-2)),
      endDate: rule.endDate || '',
      status: rule.status,
      timeZone: rule.timeZone || getTimeZone(),
    });
    setError('');
    setFormOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const response = await fetch(
        editingRule
          ? `${API_BASE}/recurring-transactions/${editingRule._id}`
          : `${API_BASE}/recurring-transactions`,
        {
          method: editingRule ? 'PUT' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
          body: JSON.stringify({
            ...form,
            amount: Number(form.amount),
            dayOfMonth: Number(form.dayOfMonth),
            endDate: form.endDate || null,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to save recurring transaction.');
      setFormOpen(false);
      setSuccess(editingRule ? 'Recurring transaction updated.' : 'Recurring transaction added.');
      await loadRecurringTransactions();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save recurring transaction.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (rule) => {
    setWorkingId(rule._id);
    setError('');
    setSuccess('');
    try {
      const status = rule.status === 'active' ? 'paused' : 'active';
      const response = await fetch(`${API_BASE}/recurring-transactions/${rule._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to change recurring transaction status.');
      setSuccess(status === 'active' ? 'Recurring transaction resumed.' : 'Recurring transaction paused.');
      await loadRecurringTransactions();
    } catch (statusError) {
      setError(statusError.message || 'Unable to change recurring transaction status.');
    } finally {
      setWorkingId('');
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setWorkingId(pendingDelete._id);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/recurring-transactions/${pendingDelete._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Unable to delete recurring transaction.');
      setPendingDelete(null);
      setSuccess('Recurring rule deleted. Generated transactions were kept.');
      await loadRecurringTransactions();
    } catch (deleteError) {
      setError(deleteError.message || 'Unable to delete recurring transaction.');
    } finally {
      setWorkingId('');
    }
  };

  if (!user) return null;

  const activeRules = rules.filter(rule => rule.status === 'active');

  return (
    <section className={`recurring-transactions ${expanded ? 'is-expanded' : ''}`}>
      <header className="recurring-header">
        <div>
          <p className="recurring-eyebrow">AUTOMATE YOUR CASH FLOW</p>
          <h2>Recurring Transactions</h2>
          <p className="recurring-description">Schedule income and bills once. Track every generated entry in your transactions.</p>
        </div>
        <div className="recurring-header-actions">
          <button
            type="button"
            className="recurring-expand-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded(value => !value)}
          >
            {expanded ? 'Hide schedules' : `View schedules (${rules.length})`}
            <span aria-hidden="true">{expanded ? '−' : '+'}</span>
          </button>
          <button type="button" className="primary-btn recurring-add-btn" onClick={openNewForm}>
            Add Recurring Transaction
          </button>
        </div>
      </header>

      {error && !formOpen && <p className="recurring-alert recurring-alert--error" role="alert">{error}</p>}
      {success && <p className="recurring-alert recurring-alert--success" role="status">{success}</p>}

      {expanded && (
        <div className="recurring-details">
          <section className="recurring-upcoming">
            <div className="recurring-subsection-heading">
              <h3>Upcoming</h3>
              <span>{activeRules.length} active schedule{activeRules.length === 1 ? '' : 's'}</span>
            </div>
            {activeRules.length === 0 ? (
              <p className="recurring-muted">Active schedules will appear here with their next run date.</p>
            ) : (
              <div className="recurring-upcoming-list">
                {activeRules.map(rule => (
                  <article className="recurring-upcoming-item" key={rule._id}>
                    <div>
                      <strong>{rule.title}</strong>
                      <span>{rule.type === 'income' ? 'Income' : 'Expense'} · {rule.frequency}</span>
                    </div>
                    <div className="recurring-upcoming-date">
                      <strong>{formatAmount(rule.amount)}</strong>
                      <span>{formatDate(rule.nextRunDate)}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="recurring-rules">
            <div className="recurring-subsection-heading">
              <h3>Your schedules</h3>
              <span>{rules.length} rule{rules.length === 1 ? '' : 's'}</span>
            </div>
            {loading ? (
              <p className="recurring-muted">Loading recurring transactions…</p>
            ) : rules.length === 0 ? (
              <p className="recurring-muted">No recurring transactions yet. Add one to automate your next payment or income.</p>
            ) : (
              <div className="recurring-rule-list">
                {rules.map(rule => (
                  <article className="recurring-rule-card" key={rule._id}>
                    <div className="recurring-rule-main">
                      <div className="recurring-rule-heading">
                        <h4>{rule.title}</h4>
                        <span className={`recurring-status recurring-status--${rule.status}`}>
                          <i /> {rule.status === 'active' ? 'Active' : rule.status === 'paused' ? 'Paused' : 'Ended'}
                        </span>
                      </div>
                      <p className="recurring-rule-amount">
                        {rule.type === 'income' ? '+' : '−'}{formatAmount(rule.amount)}
                        <span>{rule.type === 'income' ? 'Income' : 'Expense'}</span>
                      </p>
                      <div className="recurring-rule-details">
                        <span>{CATEGORIES.find(([value]) => value === rule.expenseType)?.[1] || rule.expenseType}</span>
                        <span>{rule.frequency}{rule.frequency === 'monthly' || rule.frequency === 'yearly' ? ` · Day ${rule.dayOfMonth}` : ''}</span>
                        {rule.endDate && <span>Ends {formatDate(rule.endDate)}</span>}
                      </div>
                      <p className="recurring-next-date">
                        Next scheduled: <strong>
                          {rule.status === 'active'
                            ? formatDate(rule.nextRunDate)
                            : rule.status === 'paused'
                              ? 'After resuming'
                              : 'Schedule ended'}
                        </strong>
                      </p>
                    </div>
                    <div className="recurring-rule-actions">
                      {rule.status !== 'completed' && (
                        <>
                          <button type="button" className="recurring-secondary-btn" onClick={() => openEditForm(rule)}>Edit</button>
                          <button
                            type="button"
                            className="recurring-secondary-btn"
                            disabled={workingId === rule._id}
                            onClick={() => handleStatusChange(rule)}
                          >
                            {workingId === rule._id ? 'Saving…' : rule.status === 'active' ? 'Pause' : 'Resume'}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        className="recurring-delete-btn"
                        disabled={workingId === rule._id}
                        onClick={() => setPendingDelete(rule)}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="recurring-history">
            <div className="recurring-subsection-heading">
              <h3>Generated transactions</h3>
              <span>Most recent {generatedTransactions.length}</span>
            </div>
            {generatedTransactions.length === 0 ? (
              <p className="recurring-muted">Generated transactions will be listed here and in your main transaction history.</p>
            ) : (
              <div className="recurring-generated-list">
                {generatedTransactions.map(transaction => (
                  <div className="recurring-generated-item" key={transaction._id}>
                    <div>
                      <strong>{transaction.title}</strong>
                      <span>{formatDate(transaction.date)} · {transaction.type === 'income' ? 'Income' : 'Expense'}</span>
                    </div>
                    <strong className={transaction.type === 'income' ? 'recurring-generated-income' : ''}>
                      {transaction.type === 'income' ? '+' : '−'}{formatAmount(transaction.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {formOpen && (
        <div className="recurring-modal-overlay">
          <section className="recurring-modal" role="dialog" aria-modal="true" aria-labelledby="recurring-modal-title">
            <header className="recurring-modal-header">
              <div>
                <p className="recurring-eyebrow">{editingRule ? 'UPDATE YOUR SCHEDULE' : 'SET IT ONCE'}</p>
                <h3 id="recurring-modal-title">{editingRule ? 'Edit recurring transaction' : 'Add recurring transaction'}</h3>
              </div>
              <button type="button" className="recurring-modal-close" onClick={() => setFormOpen(false)} aria-label="Close form">×</button>
            </header>
            <form className="recurring-form" onSubmit={handleSave}>
              <label>
                Transaction title
                <input
                  value={form.title}
                  onChange={event => setForm({ ...form, title: event.target.value })}
                  placeholder="e.g. Monthly Salary"
                  maxLength="100"
                  required
                />
              </label>
              <div className="recurring-form-grid">
                <label>
                  Amount (₹)
                  <input
                    type="number"
                    value={form.amount}
                    onChange={event => setForm({ ...form, amount: event.target.value })}
                    min="0.01"
                    step="0.01"
                    required
                  />
                </label>
                <label>
                  Transaction type
                  <select value={form.type} onChange={event => setForm({ ...form, type: event.target.value })}>
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </label>
                <label>
                  Category
                  <select value={form.expenseType} onChange={event => setForm({ ...form, expenseType: event.target.value })}>
                    {CATEGORIES.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                  </select>
                </label>
                <label>
                  Frequency
                  <select value={form.frequency} onChange={event => setForm({ ...form, frequency: event.target.value })}>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </label>
                <label>
                  Start date
                  <input type="date" value={form.startDate} onChange={event => setForm({ ...form, startDate: event.target.value })} required />
                </label>
                {form.frequency === 'weekly' && (
                  <p className="recurring-weekly-hint">Weekly schedules repeat on the weekday of the start date.</p>
                )}
                {(form.frequency === 'monthly' || form.frequency === 'yearly') && (
                  <label>
                    Repeat on day
                    <input
                      type="number"
                      value={form.dayOfMonth}
                      onChange={event => setForm({ ...form, dayOfMonth: event.target.value })}
                      min="1"
                      max="31"
                      required
                    />
                  </label>
                )}
                <label>
                  End date <span className="recurring-optional">(optional)</span>
                  <input type="date" value={form.endDate} min={form.startDate} onChange={event => setForm({ ...form, endDate: event.target.value })} />
                </label>
                <label>
                  Status
                  <select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </label>
              </div>
              <p className="recurring-timezone">Schedule dates follow your local time zone: {form.timeZone}</p>
              {error && <p className="recurring-alert recurring-alert--error" role="alert">{error}</p>}
              <div className="recurring-form-actions">
                <button type="button" className="recurring-secondary-btn" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Saving…' : editingRule ? 'Save changes' : 'Add schedule'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete recurring rule?"
        message="This stops future transactions. Transactions already generated will remain in your history."
        confirmLabel="Delete rule"
        isBusy={Boolean(pendingDelete && workingId === pendingDelete._id)}
        error={error}
        onCancel={() => { setPendingDelete(null); setError(''); }}
        onConfirm={handleDelete}
      />
    </section>
  );
};

export default RecurringTransactions;
