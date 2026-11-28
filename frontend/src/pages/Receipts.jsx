import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Transactions.css';
import ConfirmDialog from '../components/ConfirmDialog';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:4000'
    : 'https://expense-tracker-backend-1ttg.onrender.com');

const Receipts = ({ expenses = [], onBack }) => {
  const navigate = useNavigate();

  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receiptToDelete, setReceiptToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deletingReceipt, setDeletingReceipt] = useState(false);

  const [filterType, setFilterType] = useState('recent');

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );

  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear().toString()
  );

  const userData = localStorage.getItem('user');
  const user = userData ? JSON.parse(userData) : null;

  // Fetch receipts
  const fetchReceipts = async () => {
    const token = localStorage.getItem('token');

    setLoading(true);

    try {
      const url = filterType === 'recent'
        ? `${API_BASE}/receipts/recent`
        : filterType === 'month'
          ? `${API_BASE}/receipts/month/${selectedMonth}`
          : `${API_BASE}/receipts/year/${selectedYear}`;

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not load receipts.');
      setReceipts(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('Fetch receipts error:', err);
      setReceipts([]);
      setError(err.message || 'Could not load receipts.');
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch
  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    fetchReceipts();
  }, [filterType, selectedMonth, selectedYear]);

  // Re-fetch when expenses load
  useEffect(() => {
    if (expenses.length > 0) {
      fetchReceipts();
    }
  }, [expenses.length]);

  // Delete receipt
  const handleDelete = async () => {
    if (!receiptToDelete) return;
    const token = localStorage.getItem('token');

    setDeletingReceipt(true);
    setDeleteError('');
    try {
      const response = await fetch(
        `${API_BASE}/receipts/${receiptToDelete._id || receiptToDelete.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Could not delete receipt.');
      }

      setReceipts(prev =>
        prev.filter(
          r =>
            (r._id || r.id) !==
            (receiptToDelete._id || receiptToDelete.id)
        )
      );
      setReceiptToDelete(null);
    } catch (err) {
      console.error(err);
      setDeleteError(err.message || 'Could not delete receipt.');
    } finally {
      setDeletingReceipt(false);
    }
  };

  // Match receipt with expense
  const getMatchedExpense = receipt => {
    return expenses.find(
      exp =>
        String(exp.id) ===
          String(receipt.transactionId) ||
        String(exp._id) ===
          String(receipt.transactionId)
    );
  };

  return (
    <div className="transactions-wrapper receipts-page">
      {/* Filters */}
      <section className="transactions-filters">
        <button className="receipts-back-btn" onClick={onBack}>
          ← Overview
        </button>
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
        >
          <option value="recent">Recent receipts</option>
          <option value="month">By Month</option>
          <option value="year">By Year</option>
        </select>

        {filterType === 'month' ? (
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
          />
        ) : (
          filterType === 'year' && (
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
            >
              {[2024, 2025, 2026, 2027].map(year => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          )
        )}
      </section>

      {/* Receipts */}
      <section className="receipts-section-heading">
        <div>
          <h3>{filterType === 'recent' ? 'Your recent receipts' : 'Your receipts'}</h3>
          <p>
            {filterType === 'recent'
              ? `Showing your latest ${receipts.length} receipt${receipts.length === 1 ? '' : 's'}.`
              : `Showing ${receipts.length} receipt${receipts.length === 1 ? '' : 's'} for the selected ${filterType}.`}
          </p>
        </div>
      </section>

      <section
        className="transactions-table-card"
        style={{ padding: '20px' }}
      >

        {loading ? (

          <p
            style={{
              textAlign: 'center',
              color: '#666',
            }}
          >
            Loading receipts...
          </p>

        ) : error ? (
          <p className="receipts-error" role="alert">{error}</p>

        ) : receipts.length === 0 ? (

          <p
            style={{
              textAlign: 'center',
              color: '#555',
              fontFamily: 'Roboto Mono',
              fontSize: '13px',
            }}
          >
            {filterType === 'recent'
              ? 'No receipts uploaded yet. Receipts added to transactions will show up here.'
              : `No receipts found for this ${filterType}.`}
          </p>

        ) : (

          <div className="receipts-grid">

            {receipts.map(receipt => {

              const matchedExpense =
                getMatchedExpense(receipt);

              const title =
                matchedExpense?.title || receipt.fileName || 'Receipt';

              return (

                <div
                  key={receipt._id || receipt.id}
                  className="receipt-card"
                >

                  {/* Image Receipt */}
                  {receipt.fileType === 'image' ? (
                    <>
                      <img
                        src={receipt.fileUrl}
                        alt={title}
                        className="receipt-card-img"
                      />

                    </>
                  ) : (

                    /* PDF Receipt */
                    <div className="receipt-card-pdf">

                      <span>📄</span>

                    </div>
                  )}

                  {/* Receipt Info */}
                  <div className="receipt-card-info">
                    <p className="receipt-card-name" title={title}>{title}</p>
                    <p className="receipt-card-date">
                      {receipt.createdAt
                        ? new Date(receipt.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                        : 'Receipt'}
                    </p>

                    <div className="receipt-card-actions">

                      <a
                        href={receipt.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="edit-btn"
                      >
                        View
                      </a>

                      <button
                        className="delete-btn"
                        onClick={() => {
                          setDeleteError('');
                          setReceiptToDelete(receipt);
                        }}
                      >
                        Delete
                      </button>

                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(receiptToDelete)}
        title="Delete receipt?"
        message="This receipt will be permanently removed from your account."
        isBusy={deletingReceipt}
        error={deleteError}
        onCancel={() => {
          setReceiptToDelete(null);
          setDeleteError('');
        }}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default Receipts;