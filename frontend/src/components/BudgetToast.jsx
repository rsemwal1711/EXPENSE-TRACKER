import { useEffect } from 'react';
import './BudgetToast.css';

const BudgetToast = ({ notice, onDismiss, onOpenBudgets }) => {
  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(onDismiss, 7000);
    return () => window.clearTimeout(timeout);
  }, [notice, onDismiss]);

  if (!notice) return null;

  return (
    <aside
      className={`budget-toast budget-toast--${notice.severity}`}
      role="alert"
      aria-live="assertive"
    >
      <button
        type="button"
        className="budget-toast-open"
        aria-label="View budget page"
        onClick={onOpenBudgets}
      >
        <span className="budget-toast-icon" aria-hidden="true">
          {notice.severity === 'danger' ? '!' : (
            <svg viewBox="0 0 48 48" fill="none">
              <path d="m8 36 11-12 8 7L40 13M29 13h11v11" />
            </svg>
          )}
        </span>
        <span className="budget-toast-divider" aria-hidden="true" />
        <span className="budget-toast-content">
          <strong>{notice.title}</strong>
          <span className="budget-toast-messages">
            {notice.messages.map(message => <span key={message}>{message}</span>)}
          </span>
          <span className="budget-toast-link">View budget <span aria-hidden="true">→</span></span>
        </span>
      </button>
      <button type="button" className="budget-toast-dismiss" aria-label="Dismiss budget alert" onClick={onDismiss}>×</button>
      <span className="budget-toast-timer" aria-hidden="true" />
    </aside>
  );
};

export default BudgetToast;
