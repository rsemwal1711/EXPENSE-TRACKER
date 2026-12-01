import { useEffect, useState } from 'react';
import {
  BUDGET_CATEGORIES,
  formatCurrency,
  getLocalMonth,
  requestBudget,
} from './budgetUtils';
import ConfirmDialog from '../components/ConfirmDialog';
import './Budgets.css';

const formatStatus = status => ({
  'on-track': 'On track',
  'near-limit': 'Near your limit',
  'over-budget': 'Over budget',
  'not-set': 'No limit set',
}[status] || status);

const Budgets = () => {
  const [month, setMonth] = useState(getLocalMonth);
  const [summary, setSummary] = useState(null);
  const [overallLimit, setOverallLimit] = useState('');
  const [alertThreshold, setAlertThreshold] = useState('80');
  const [categoryLimits, setCategoryLimits] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSuccess('');

    requestBudget(month)
      .then(data => {
        if (!active) return;
        setSummary(data);
        setOverallLimit(data.budget ? String(data.budget.overallLimit) : '');
        setAlertThreshold(String(data.budget?.alertThreshold ?? 80));
        setCategoryLimits(Object.fromEntries(
          (data.budget?.categoryLimits || []).map(item => [item.category, String(item.limit)]),
        ));
      })
      .catch(loadError => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [month]);

  const handleSave = async event => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const data = await requestBudget(month, {
        method: 'PUT',
        body: {
          overallLimit: Number(overallLimit),
          alertThreshold: Number(alertThreshold),
          categoryLimits: Object.entries(categoryLimits)
            .filter(([, limit]) => limit !== '')
            .map(([category, limit]) => ({ category, limit: Number(limit) })),
        },
      });
      setSummary(data);
      setOverallLimit(String(data.budget.overallLimit));
      setCategoryLimits(Object.fromEntries(
        data.budget.categoryLimits.map(item => [item.category, String(item.limit)]),
      ));
      setSuccess(`Budget saved for ${month}.`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    setSuccess('');

    try {
      const data = await requestBudget(month, { method: 'DELETE' });
      setSummary(data);
      setOverallLimit('');
      setAlertThreshold('80');
      setCategoryLimits({});
      setConfirmDelete(false);
      setSuccess(`Budget deleted for ${month}.`);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
    }
  };

  const spendingByCategory = new Map(
    (summary?.categories || []).map(item => [item.category, item]),
  );
  const overall = summary?.overall;

  return (
    <main className="budgets-page">
      <header className="budgets-page-heading">
        <div>
          <p className="budget-eyebrow">PLAN YOUR SPENDING</p>
          <h3>Monthly budgets</h3>
          <p>Set a monthly limit and keep category spending in view.</p>
        </div>
        <label className="budget-month-picker">
          Budget month
          <input
            type="month"
            value={month}
            onChange={event => setMonth(event.target.value)}
          />
        </label>
      </header>

      {loading ? (
        <p className="budgets-message">Loading this month’s budget…</p>
      ) : (
        <>
          <section className="budget-period-card">
            {overall?.limit === null ? (
              <>
                <div>
                  <p className="budget-eyebrow">YOUR SPENDING PLAN</p>
                  <h4>No budget set for {month}</h4>
                  <p>Choose an overall limit below to start tracking your progress.</p>
                </div>
              </>
            ) : (
              <>
                <div className="budget-period-heading">
                  <div>
                    <p className="budget-eyebrow">YOUR SPENDING PLAN</p>
                    <h4>{formatCurrency(overall.spent)} <span>of {formatCurrency(overall.limit)}</span></h4>
                  </div>
                  <span className={`budget-status budget-status--${overall.status}`}>
                    {formatStatus(overall.status)}
                  </span>
                </div>
                <div
                  className={`budget-progress-track budget-progress-track--${overall.status}`}
                  role="progressbar"
                  aria-label="Monthly budget used"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={Math.min(overall.percentage, 100)}
                >
                  <span style={{ width: `${Math.min(overall.percentage, 100)}%` }} />
                </div>
                <div className="budget-period-footer">
                  <span>{overall.percentage}% used · Warning at {overall.threshold}%</span>
                  <strong>
                    {overall.remaining < 0 ? 'Over by ' : 'Remaining '}
                    {formatCurrency(Math.abs(overall.remaining))}
                  </strong>
                </div>
              </>
            )}
          </section>

          <form className="budget-editor" onSubmit={handleSave}>
            <div className="budget-editor-heading">
              <div>
                <p className="budget-eyebrow">SET YOUR LIMITS</p>
                <h4>Budget settings</h4>
              </div>
              <p>Income is excluded. Expenses count toward both their category and the overall budget.</p>
            </div>

            <div className="budget-settings-grid">
              <label>
                Overall monthly limit (₹)
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={overallLimit}
                  onChange={event => setOverallLimit(event.target.value)}
                  placeholder="e.g. 40000"
                  required
                />
              </label>
              <label>
                Warn me when I’ve spent
                <select
                  value={alertThreshold}
                  onChange={event => setAlertThreshold(event.target.value)}
                >
                  <option value="60">60% of a limit</option>
                  <option value="70">70% of a limit</option>
                  <option value="80">80% of a limit</option>
                  <option value="90">90% of a limit</option>
                </select>
              </label>
            </div>

            <div className="budget-category-heading">
              <div>
                <h5>Category limits <span>Optional</span></h5>
                <p>Category limits together can’t exceed your overall limit.</p>
              </div>
            </div>

            <div className="budget-category-grid">
              {BUDGET_CATEGORIES.map(([category, label]) => {
                const categorySummary = spendingByCategory.get(category);
                return (
                  <label className="budget-category-field" key={category}>
                    <span>{label}</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={categoryLimits[category] || ''}
                      onChange={event => setCategoryLimits(current => ({
                        ...current,
                        [category]: event.target.value,
                      }))}
                      placeholder="No limit"
                      aria-label={`${label} monthly limit in rupees`}
                    />
                    {summary?.budget && (
                      <small>Spent {formatCurrency(categorySummary?.spent || 0)}</small>
                    )}
                  </label>
                );
              })}
            </div>

            {error && <p className="budgets-feedback budgets-feedback--error" role="alert">{error}</p>}
            {success && <p className="budgets-feedback" role="status">{success}</p>}
            <div className="budget-save-row">
              <p>Changes apply to this month’s recorded expenses.</p>
              <div className="budget-actions">
                {summary?.budget && (
                  <button
                    type="button"
                    className="budget-delete-btn"
                    onClick={() => { setError(''); setConfirmDelete(true); }}
                    disabled={saving || deleting}
                  >
                    Delete budget
                  </button>
                )}
                <button type="submit" className="primary-btn" disabled={saving || deleting}>
                  {saving ? 'Saving…' : summary?.budget ? 'Update budget' : 'Create budget'}
                </button>
              </div>
            </div>
          </form>
        </>
      )}

      {!loading && error && (
        <p className="budgets-feedback budgets-feedback--error" role="alert">{error}</p>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this month’s budget?"
        message={`This removes the saved limits for ${month}. Your transactions will not be deleted.`}
        confirmLabel="Delete budget"
        isBusy={deleting}
        error={error}
        onCancel={() => { setConfirmDelete(false); setError(''); }}
        onConfirm={handleDelete}
      />
    </main>
  );
};

export default Budgets;
