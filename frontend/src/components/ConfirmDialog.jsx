import './ConfirmDialog.css';

const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  isBusy = false,
  error = '',
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div className="app-confirm-overlay">
      <section
        className="app-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-confirm-title"
        aria-describedby="app-confirm-message"
      >
        <span className="app-confirm-icon" aria-hidden="true">!</span>
        <h2 id="app-confirm-title">{title}</h2>
        <p id="app-confirm-message">{message}</p>
        {error && <p className="app-confirm-error" role="alert">{error}</p>}
        <div className="app-confirm-actions">
          <button type="button" className="app-confirm-cancel" onClick={onCancel} disabled={isBusy}>
            {cancelLabel}
          </button>
          <button type="button" className="app-confirm-danger" onClick={onConfirm} disabled={isBusy} autoFocus>
            {isBusy ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
};

export default ConfirmDialog;
