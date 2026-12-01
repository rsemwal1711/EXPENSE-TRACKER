  import './Transactions.css';
  import { useState, useEffect, useCallback } from 'react';
  import { useNavigate } from 'react-router-dom';
  import TransactionIcon from '../components/TransactionIcon';
  import RecurringTransactions from '../components/RecurringTransactions';
  import { requestBudget } from './budgetUtils';
  import { getBudgetThresholdNotice } from './budgetAlertUtils';

  const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : 'https://expense-tracker-backend-1ttg.onrender.com');
  const Transactions = () => {
    const [expenses, setExpenses] = useState([]);
    const [visibleCount, setVisibleCount] = useState(5);
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState('date');
    const [sortOrder, setSortOrder] = useState('desc');
    const [filterMonth, setFilterMonth] = useState('');
    const [showAddForm, setShowAddForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [newExpense, setNewExpense] = useState({ title: '', amount: '', date: '', type: 'expense', expenseType: 'other' });
    const [editExpense, setEditExpense] = useState({ title: '', amount: '', date: '', type: 'expense', expenseType: 'other' });
    const [deleteConfirm, setDeleteConfirm] = useState(null);

    const navigate = useNavigate();

    const userData = localStorage.getItem('user');
    const user = userData ? JSON.parse(userData) : null;

    const readBudgetSnapshot = async (date) => {
      const month = date?.slice(0, 7);
      if (!month) return null;
      try {
        return await requestBudget(month);
      } catch (error) {
        console.error(`Could not check the ${month} budget:`, error);
        return null;
      }
    };

    const announceBudgetCrossing = current => {
      const notice = getBudgetThresholdNotice(current);
      if (notice) {
        window.dispatchEvent(new CustomEvent('budget-alert', { detail: notice }));
      }
    };

    const announceBudgetCheckUnavailable = () => {
      window.dispatchEvent(new CustomEvent('budget-alert', {
        detail: {
          severity: 'warning',
          title: 'Budget status unavailable',
          messages: ['Your transaction was saved, but its budget status could not be checked.'],
        },
      }));
    };

    const fetchExpenses = useCallback(async () => {
      if (!user?._id) return;
      const token = localStorage.getItem('token');
      try {
        const response = await fetch(`${API_BASE}/expenses/${user._id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        // setExpenses(data);
        setExpenses(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Fetch error:', err);
      }
    }, [user?._id]);

    useEffect(() => {
      if (!user) navigate('/login');
      else fetchExpenses();
    }, []);

    const handleDelete = async (expenseId) => {
      const userId = user?._id || user?.id;
      if (!userId) return;
      const token = localStorage.getItem('token');
      try {
        await fetch(`${API_BASE}/expenses/${userId}/${expenseId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
        setExpenses(expenses.filter(e => e._id !== expenseId));
        setDeleteConfirm(null);
      } catch (err) {
        alert('Error deleting expense', err);
      }
    };

    const handleAdd = async (e) => {
    e.preventDefault();
    if (!user?._id || !newExpense.title || !newExpense.amount || !newExpense.date) return;
    const token = localStorage.getItem('token');

    try {
      const response = await fetch(`${API_BASE}/expenses/${user._id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newExpense)
      });
      if (!response.ok) throw new Error('Failed to add');
      const data = await response.json();

      const addedExpense = data.expense || data;
      setExpenses([addedExpense, ...expenses]);
      if (addedExpense.type !== 'income') {
        const currentBudget = await readBudgetSnapshot(addedExpense.date);
        if (currentBudget) {
          announceBudgetCrossing(currentBudget);
        } else {
          announceBudgetCheckUnavailable();
        }
      }
      setNewExpense({ title: '', amount: '', date: '', type: 'expense', expenseType: 'other' });
      setShowAddForm(false);

    } catch (err) {
      console.error('Error adding expense:', err);
      alert('Error adding expense: ' + err.message);
    }
  };

    const handleEdit = async (e) => {
      e.preventDefault();
      if (!user?._id || !editExpense.title || !editExpense.amount || !editExpense.date) return;
      const token = localStorage.getItem('token');

      try {
        const response = await fetch(`${API_BASE}/expenses/${user._id}/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(editExpense)
        });
        if (!response.ok) throw new Error('Failed to update');
        const data = await response.json();

        const updatedExpense = data.expense || data;
        setExpenses(expenses.map(exp => exp._id === editingId ? updatedExpense : exp));
        if (updatedExpense.type !== 'income') {
          const currentBudget = await readBudgetSnapshot(updatedExpense.date);
          if (currentBudget) {
            announceBudgetCrossing(currentBudget);
          } else {
            announceBudgetCheckUnavailable();
          }
        }
        setEditingId(null);
        setEditExpense({ title: '', amount: '', date: '', type: 'expense', expenseType: 'other' });

      } catch (err) {
        alert('Error updating expense', err);
      }
    };

    const startEdit = (expense) => {
      setEditingId(expense._id);
      setEditExpense({
        title: expense.title,
        amount: expense.amount,
        date: expense.date,
        type: expense.type || 'expense',
        expenseType: expense.expenseType || 'other',
      });
    };

    const cancelEdit = () => {
      setEditingId(null);
      setEditExpense({ title: '', amount: '', date: '' });
    };

    const filtered = expenses
      .filter(e => {
        const matchSearch = e.title.toLowerCase().includes(search.toLowerCase());
        const matchMonth = filterMonth ? e.date?.startsWith(filterMonth) : true;
        return matchSearch && matchMonth;
      })
      .sort((a, b) => {
        let valA, valB;
        if (sortBy === 'amount') { valA = a.amount; valB = b.amount; }
        else if (sortBy === 'title') { valA = a.title.toLowerCase(); valB = b.title.toLowerCase(); }
        else { valA = a.date; valB = b.date; }
        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
    const visibleTransactions = filtered.slice(0, visibleCount);

    const totalIncome = filtered.filter(e => e.type === 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const totalExpense = filtered.filter(e => e.type !== 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const total = totalIncome - totalExpense;
    const incomeCount = filtered.filter(e => e.type === 'income').length;
    const expenseCount = filtered.length - incomeCount;

    if (!user) return null;

    return (
      <div className="transactions-wrapper">

        <section className="transactions-filters">
          <button
            className="primary-btn"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            {showAddForm ? 'Cancel' : '+ Add Transaction'}
          </button>
          <input
            type="text"
            placeholder="Search transactions..."
            value={search}
            onChange={e => { setSearch(e.target.value); setVisibleCount(5); }}
          />
          <input
            type="month"
            value={filterMonth}
            onChange={e => { setFilterMonth(e.target.value); setVisibleCount(5); }}
            aria-label="Filter by month"
          />
          <div className="transactions-select-wrap">
            <select value={sortBy} onChange={e => { setSortBy(e.target.value); setVisibleCount(5); }} aria-label="Sort transactions by">
              <option value="date">Sort by Date</option>
              <option value="amount">Sort by Amount</option>
              <option value="title">Sort by Title</option>
            </select>
          </div>
          <div className="transactions-select-wrap">
            <select value={sortOrder} onChange={e => { setSortOrder(e.target.value); setVisibleCount(5); }} aria-label="Sort order">
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
          {(search || filterMonth) && (
            <button className="filter-clear-btn" onClick={() => { setSearch(''); setFilterMonth(''); setVisibleCount(5); }}>Clear Filters</button>
          )}
        </section>

        {/* Add Transaction Form */}
        {showAddForm && (
          <section className="transactions-form-card">
            <div className="transactions-form-heading">
              <div>
                <p className="transactions-form-eyebrow">QUICK ENTRY</p>
                <h3>Add a transaction</h3>
              </div>
              <p>Record income or expenses in a few steps.</p>
            </div>
            <form onSubmit={handleAdd} className={`expense-form ${newExpense.type === 'income' ? 'expense-form--income' : ''}`}>
              <div className="form-row">
                <div className="transaction-form-select-wrap">
                  <select
                    value={newExpense.type}
                    onChange={(e) => setNewExpense({ ...newExpense, type: e.target.value })}
                    aria-label="Transaction type"
                    required
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Transaction title"
                  value={newExpense.title}
                  onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })}
                  required
                />
                <input
                  type="number"
                  placeholder="Amount"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                  min="0"
                  step="0.01"
                  required
                />
                <input
                  type="date"
                  value={newExpense.date}
                  onChange={(e) => setNewExpense({ ...newExpense, date: e.target.value })}
                  required
                />
                {newExpense.type === 'expense' && (
                  <div className="transaction-form-select-wrap">
                    <select
                      value={newExpense.expenseType}
                      onChange={(e) => setNewExpense({ ...newExpense, expenseType: e.target.value })}
                      aria-label="Transaction category"
                    >
                      <option value="grocery">Grocery</option>
                      <option value="electronics">Electronics</option>
                      <option value="food">Food</option>
                      <option value="transport">Transport</option>
                      <option value="entertainment">Entertainment</option>
                      <option value="utilities">Utilities</option>
                      <option value="healthcare">Healthcare</option>
                      <option value="education">Education</option>
                      <option value="shopping">Shopping</option>
                      <option value="salary">Salary</option>
                      <option value="rent">Rent</option>
                      <option value="bills">Bills</option>
                      <option value="subscriptions">Subscriptions</option>
                      <option value="investments">Investments</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="form-actions">
                <button type="submit" className="primary-btn">Add Transaction</button>
                <button type="button" className="cancel-btn" onClick={() => setShowAddForm(false)}>Cancel</button>
              </div>
            </form>
          </section>
        )}

        <RecurringTransactions />

        {/* Summary */}
        <section className="transactions-summary">
          <article className="transaction-stat transaction-stat--expense">
            <span className="transaction-stat-icon" aria-hidden="true">▣</span>
            <div>
              <p>Total Expenses</p>
              <strong>₹{totalExpense.toLocaleString('en-IN')}</strong>
              <span>{expenseCount} expense transaction{expenseCount !== 1 ? 's' : ''}</span>
            </div>
          </article>
          <article className="transaction-stat transaction-stat--income">
            <span className="transaction-stat-icon" aria-hidden="true">↗</span>
            <div>
              <p>Total Income</p>
              <strong>₹{totalIncome.toLocaleString('en-IN')}</strong>
              <span>{incomeCount} income transaction{incomeCount !== 1 ? 's' : ''}</span>
            </div>
          </article>
          <article className="transaction-stat transaction-stat--balance">
            <span className="transaction-stat-icon" aria-hidden="true">⚖</span>
            <div>
              <p>Balance</p>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
              <span>Income minus expenses</span>
            </div>
          </article>
        </section>

        {/* Table */}
        <section className="transactions-table-card">
          {filtered.length === 0 ? (
            <p className="analytics-empty">No transactions found.</p>
          ) : (
            <table className="transactions-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Type</th>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleTransactions.map((expense, index) => (
                 <tr 
                  key={expense._id} 
                  onClick={() => navigate(`/transaction/${expense._id}`)}
                  style={{ cursor: 'pointer' }}
                >
                    {editingId === expense._id ? (
                      <>
                        <td data-label="#">{index + 1}</td>
                        <td data-label="Title" colSpan="3">
                          <form onSubmit={handleEdit} className="inline-edit-form">
                            <div className="form-row">
                              <input
                                type="text"
                                placeholder="Title"
                                value={editExpense.title}
                                onChange={(e) => setEditExpense({ ...editExpense, title: e.target.value })}
                                required
                              />
                              <input
                                type="number"
                                placeholder="Amount"
                                value={editExpense.amount}
                                onChange={(e) => setEditExpense({ ...editExpense, amount: e.target.value })}
                                min="0"
                                step="0.01"
                                required
                              />
                              <input
                                type="date"
                                value={editExpense.date}
                                onChange={(e) => setEditExpense({ ...editExpense, date: e.target.value })}
                                required
                              />
                            </div>
                          </form>
                        </td>
                        <td data-label="Actions">
                          <button className="edit-btn" onClick={handleEdit}>Save</button>
                          <button className="delete-btn" onClick={cancelEdit}>Cancel</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td data-label="#">{index + 1}</td>
                        <td data-label="Type">
                          <span className={`type-badge type-badge--${expense.type || 'expense'}`}>
                            {expense.type === 'income' ? 'Income' : 'Expense'}
                          </span>
                        </td>
                        <td data-label="Title">
                          <span className="transaction-title-cell">
                            {expense.title}
                            {expense.recurringOccurrenceId && <span className="transaction-source-badge">Recurring</span>}
                          </span>
                        </td>
                        <td data-label="Category">
                          <span className="transaction-category">
                            <TransactionIcon
                              title={expense.title}
                              category={expense.expenseType}
                              type={expense.type}
                            />
                            {expense.expenseType || 'Other'}
                          </span>
                        </td>
                        <td data-label="Date">{expense.date}</td>
                        <td data-label="Amount" className={expense.type === 'income' ? 'amount-income' : 'amount-expense'}>
                          {expense.type === 'income' ? '+' : '-'}₹{Number(expense.amount).toLocaleString('en-IN')}
                        </td>
                        <td data-label="Actions">
                          <button className="edit-btn" onClick={(e) => { e.stopPropagation(); startEdit(expense); }}>Edit</button>
                          <button className="delete-btn" onClick={(e) => { e.stopPropagation(); setDeleteConfirm(expense._id); }}>Delete</button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="transactions-table-footer">
            Showing {visibleTransactions.length} of {filtered.length} transaction{filtered.length !== 1 ? 's' : ''}
          </div>
          {filtered.length > 5 && (
            <button
              type="button"
              className="primary-btn transactions-show-more"
              onClick={() => setVisibleCount(count => (
                count >= filtered.length ? 5 : Math.min(count + 5, filtered.length)
              ))}
            >
              {visibleCount >= filtered.length ? 'Show fewer transactions' : 'Show more transactions'}
            </button>
          )}
        </section>

        {/* Delete Confirmation Dialog */}
        {deleteConfirm && (
          <div className="delete-confirm-overlay">
            <div className="delete-confirm-dialog">
              <h3>Delete Transaction</h3>
              <p>Are you sure you want to delete this transaction? This action cannot be undone.</p>
              <div className="delete-confirm-actions">
                <button className="cancel-btn" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                <button className="delete-btn" onClick={() => handleDelete(deleteConfirm)}>Delete</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  export default Transactions;