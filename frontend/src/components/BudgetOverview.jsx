import { useEffect, useState } from 'react';
import { formatCurrency, getLocalMonth, requestBudget } from '../pages/budgetUtils';
import './BudgetOverview.css';

const STATUS_LABELS = {
  'on-track': 'On track',
  'near-limit': 'Near your limit',
  'over-budget': 'Over budget',
};

const BudgetOverview = ({ onManage }) => {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const month = getLocalMonth();

  useEffect(() => {
    let active = true;
    requestBudget(month)
      .then(data => {
        if (active) setSummary(data);
      })
      .catch(loadError => {
        if (active) setError(loadError.message);
      });

    return () => { active = false; };
  }, [month]);

  const budget = summary?.budget;
  const overall = summary?.overall;
  const warnings = (summary?.categories || [])
    .filter(category => category.limit !== null && category.status !== 'on-track')
    .sort((first, second) => second.percentage - first.percentage)
    .slice(0, 3);

  return (
    <section className="budget-overview card">
      <div className="budget-overview-heading">
        <div>
          <p className="budget-eyebrow">THIS MONTH</p>
          <h3>Monthly budget</h3>
        </div>
        <button type="button" className="budget-manage-link" onClick={onManage}>
          Manage budgets <span aria-hidden="true">→</span>
        </button>
      </div>

      {error ? (
        <p className="budget-overview-message" role="status">{error}</p>
      ) : !summary ? (
        <p className="budget-overview-message">Loading your budget…</p>
      ) : !budget ? (
        <div className="budget-overview-empty">
          <p>Set a monthly limit to see how your spending is tracking.</p>
          <button type="button" className="primary-btn" onClick={onManage}>Set a budget</button>
        </div>
      ) : (
        <>
          <div className="budget-overview-values">
            <div>
              <span>Spent</span>
              <strong>{formatCurrency(overall.spent)}</strong>
            </div>
            <div className="budget-overview-remaining">
              <span>{overall.remaining < 0 ? 'Over by' : 'Remaining'}</span>
              <strong>{formatCurrency(Math.abs(overall.remaining))}</strong>
            </div>
            <div className="budget-overview-limit">
              <span>Monthly limit</span>
              <strong>{formatCurrency(overall.limit)}</strong>
            </div>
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
          <div className="budget-overview-footer">
            <span>{overall.percentage}% used · Warning at {overall.threshold}%</span>
            <span className={`budget-status budget-status--${overall.status}`}>
              {STATUS_LABELS[overall.status]}
            </span>
          </div>
          {warnings.length > 0 && (
            <ul className="budget-warning-list">
              {warnings.map(category => (
                <li key={category.category}>
                  <strong>{category.category}</strong>
                  {category.status === 'over-budget'
                    ? ` is over by ${formatCurrency(Math.abs(category.remaining))}`
                    : ` has ${formatCurrency(category.remaining)} left`}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

export default BudgetOverview;
