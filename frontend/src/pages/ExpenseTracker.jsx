import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import './ExpenseTracker.css';
import TransactionIcon from '../components/TransactionIcon';
import Transactions from './Transactions';
import Goals from './Goals';
import Analytics from './Analytics';
import ExpenseAnalytics from './ExpenseAnalytics';
import Settings from './Settings';
import Receipts from './Receipts';
import Budgets from './Budgets';
import BudgetOverview from '../components/BudgetOverview';
import BudgetToast from '../components/BudgetToast';
import { getLocalMonth } from './budgetUtils';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : 'https://expense-tracker-backend-1ttg.onrender.com');
const parseJsonSafely = async (response) => {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { message: text || 'Invalid JSON response', status: response.status, body: text };
  }
};

const ExpenseTracker = () => {
  const [expenses, setExpenses] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
  const [goalPreview, setGoalPreview] = useState([]);
  const [goalSocket, setGoalSocket] = useState(null);
  const [goalPreviewError, setGoalPreviewError] = useState('');
  const [budgetToast, setBudgetToast] = useState(null);
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });
  const [profilePictureUrl, setProfilePictureUrl] = useState(() => user?.profilePicture || '');
  const [profilePictureRefreshKey, setProfilePictureRefreshKey] = useState(0);
  const profilePictureObjectUrlRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleBudgetAlert = event => {
      setBudgetToast({ ...event.detail, id: Date.now() });
    };
    window.addEventListener('budget-alert', handleBudgetAlert);
    return () => window.removeEventListener('budget-alert', handleBudgetAlert);
  }, []);

  const dismissBudgetToast = useCallback(() => setBudgetToast(null), []);
  const openBudgetPage = useCallback(() => {
    setBudgetToast(null);
    setActiveTab('budgets');
    setSidebarOpen(false);
  }, []);

  const fetchExpenses = useCallback(async () => {
  const userId = user?._id || user?.id;
  if (!userId) return;

  // Retrieve token from localStorage
  const token = localStorage.getItem('token');

  try {
    const response = await fetch(`${API_BASE}/expenses/${userId}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) throw new Error(`Failed to fetch: ${response.status}`);
    const data = await response.json();
    setExpenses(data);
  } catch (err) {
    console.error("Fetch error:", err);
  }
// }, [user?._id]);
}, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
    } else {
      fetchExpenses();
    }
  }, [user, navigate, fetchExpenses]);

  useEffect(() => {
    if (!user) {
      setGoalPreview([]);
      setGoalSocket(null);
      return undefined;
    }

    const token = localStorage.getItem('token');
    if (!token) return undefined;

    let receivedGoalEvent = false;
    const socket = io(API_BASE, { auth: { token } });
    setGoalSocket(socket);

    socket.on('connect_error', (error) => {
      console.error('Goal live updates unavailable:', error.message);
      setGoalPreviewError('Live goal updates are temporarily unavailable.');
    });
    socket.on('connect', () => setGoalPreviewError(''));
    socket.on('goal:updated', ({ action, goal }) => {
      receivedGoalEvent = true;
      setGoalPreview(current => {
        if (action === 'deleted' || action === 'completed') {
          return current.filter(item => item._id !== goal._id);
        }
        return current.some(item => item._id === goal._id)
          ? current.map(item => item._id === goal._id ? goal : item)
          : [goal, ...current];
      });
    });

    const loadGoalPreview = async () => {
      try {
        const response = await fetch(`${API_BASE}/goals`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Could not load goal progress.');
        if (!receivedGoalEvent) setGoalPreview(data.activeGoals || []);
        setGoalPreviewError('');
      } catch (error) {
        console.error('Failed to load goal progress:', error);
        setGoalPreviewError('Goal progress could not be loaded.');
      }
    };

    loadGoalPreview();
    return () => {
      socket.disconnect();
      setGoalSocket(current => current === socket ? null : current);
    };
  }, [user?._id, user?.id]);

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    const userId = user?._id || user?.id;

    const fetchProfilePicture = async () => {
      try {
        const response = await fetch(`${API_BASE}/users/profile-picture`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        if (response.status === 404) {
          if (active) setProfilePictureUrl(user?.profilePicture || '');
          return;
        }
        if (!response.ok) throw new Error(`Failed to load profile picture: ${response.status}`);

        const imageUrl = URL.createObjectURL(await response.blob());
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

    if (!userId) {
      setProfilePictureUrl('');
      return undefined;
    }

    fetchProfilePicture();
    return () => {
      active = false;
      if (objectUrl && profilePictureObjectUrlRef.current === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        profilePictureObjectUrlRef.current = null;
      }
    };
  }, [user?._id, user?.id, user?.profilePicture, profilePictureRefreshKey]);

  useEffect(() => () => {
    if (profilePictureObjectUrlRef.current) {
      URL.revokeObjectURL(profilePictureObjectUrlRef.current);
    }
  }, []);

  useEffect(() => {
    document.body.classList.toggle('light', theme === 'light');
  }, [theme]);

  // Listen for localStorage changes (when user profile is updated)
  useEffect(() => {
    const handleStorageChange = () => {
      const userData = localStorage.getItem('user');
      const updatedUser = userData ? JSON.parse(userData) : null;
      setUser(updatedUser);
    };

    window.addEventListener('storage', handleStorageChange);

    // Also listen for custom events (for same-tab updates)
    const handleUserUpdate = () => {
      const userData = localStorage.getItem('user');
      const updatedUser = userData ? JSON.parse(userData) : null;
      setUser(updatedUser);
      setProfilePictureRefreshKey((current) => current + 1);
    };

    window.addEventListener('userProfileUpdated', handleUserUpdate);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('userProfileUpdated', handleUserUpdate);
    };
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('theme', nextTheme);
  };

  const closeSidebar = () => setSidebarOpen(false);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    setSidebarOpen(false);
    navigate('/login');
    // window.location.href = '/login';
  };

  const totalIncome = expenses.filter(e => e.type === 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalExpense = expenses.filter(e => e.type !== 'income').reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const total = totalIncome - totalExpense;
  const currentMonth = getLocalMonth();
  const monthIncome = expenses.filter(e => e.type === 'income' && e.date?.startsWith(currentMonth)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const monthExpense = expenses.filter(e => e.type !== 'income' && e.date?.startsWith(currentMonth)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const monthTotal = monthIncome - monthExpense;
  const averageExpense = expenses.length ? totalExpense / expenses.length : 0;

  // Calculate additional stats
  const lastMonth = new Date();
  lastMonth.setDate(1);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  const lastMonthKey = getLocalMonth(lastMonth);
  const lastMonthIncome = expenses.filter(e => e.type === 'income' && e.date?.startsWith(lastMonthKey)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const lastMonthExpense = expenses.filter(e => e.type !== 'income' && e.date?.startsWith(lastMonthKey)).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const lastMonthTotal = lastMonthIncome - lastMonthExpense;
  const monthChange = lastMonthTotal ? ((monthTotal - lastMonthTotal) / Math.abs(lastMonthTotal) * 100) : 0;

  const todayIncome = expenses
    .filter(e => e.type === 'income' && e.date === new Date().toISOString().split('T')[0])
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const todayExpenses = expenses
    .filter(e => e.type !== 'income' && e.date === new Date().toISOString().split('T')[0])
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const todayTotal = todayIncome - todayExpenses;

  const weeklyIncome = expenses
    .filter(e => {
      const expenseDate = new Date(e.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return e.type === 'income' && expenseDate >= weekAgo;
    })
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const weeklyExpenses = expenses
    .filter(e => {
      const expenseDate = new Date(e.date);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return e.type !== 'income' && expenseDate >= weekAgo;
    })
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const weeklyTotal = weeklyIncome - weeklyExpenses;

  if (!user) return null;

  const NAV_ITEMS = [
    { id: 'overview', icon: '◈', label: 'Overview' },
    { id: 'transactions', icon: '⇄', label: 'Transactions' },
    { id: 'goals', icon: '◎', label: 'Goals' },
    { id: 'budgets', icon: '◫', label: 'Budgets' },
    // { id: 'analytics', icon: '⌇', label: 'Analytics' },
    { id: 'expenseAnalytics', icon: '⌇', label: 'Expense Analytics' },
    { id: 'charts', icon: '⌇', label: 'Charts' },
    { id: 'receipts', icon: '🧾', label: 'Receipts' },
    { id: 'settings', icon: '⚙', label: 'Settings' },
  ];

  const PAGE_TITLES = {
    overview: 'Overview',
    transactions: 'Transactions',
    goals: 'Goals',
    budgets: 'Budgets',
    expenseAnalytics: 'Expense Analytics',
    expense: 'Charts',
    settings: 'Settings',
    receipts: 'Receipts'
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'transactions':
        return <Transactions />;
      case 'goals':
        return <Goals socket={goalSocket} />;
      case 'budgets':
        return <Budgets />;
      // case 'analytics':
      //   return <Analytics />;
      case 'expenseAnalytics':
        return <ExpenseAnalytics />;
      case 'charts':
        return <Analytics />
      case 'settings':
        return <Settings />;
       case 'receipts':
         return <Receipts expenses={expenses} onBack={() => setActiveTab('overview')} />;
      default:
        return (
          <>
            <section className="overview-intro">
              <p className="overview-intro-eyebrow">YOUR MONEY, IN FOCUS</p>
              <h3>Your financial snapshot</h3>
              <p>A clear view of your money today, this week, and this month.</p>
            </section>

            {goalPreviewError && <p className="goal-preview-error" role="status">{goalPreviewError}</p>}
            {goalPreview.length > 0 && (
              <section className="goal-live-summary" aria-live="polite">
                <div className="goal-live-summary-heading">
                  <div>
                    <p className="overview-intro-eyebrow">SAVINGS GOALS · LIVE</p>
                    <h3>Keep your goals in sight</h3>
                  </div>
                  <button className="goal-summary-link" type="button" onClick={() => setActiveTab('goals')}>View goals →</button>
                </div>
                <div className="goal-live-summary-list">
                  {goalPreview.slice(0, 3).map(goal => (
                    <div className="goal-live-summary-item" key={goal._id}>
                      <span>{goal.name}</span>
                      <strong>₹{Math.max(0, goal.targetAmount - goal.savedAmount).toLocaleString('en-IN')} left</strong>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <BudgetOverview onManage={() => setActiveTab('budgets')} />

            {/* Quick Actions */}
            <section className="quick-actions">
              <h3>Quick Actions</h3>
              <div className="quick-actions-grid">
                <button
                  className="quick-action-btn"
                  onClick={() => setActiveTab('transactions')}
                >
                  <span className="quick-action-icon">➕</span>
                  <span>Add Expense</span>
                </button>
                {/* <button
                  className="quick-action-btn"
                  onClick={() => setActiveTab('analytics')}
                >
                  <span className="quick-action-icon">📊</span>
                  <span>View Analytics</span>
                </button> */}
                <button
                  className="quick-action-btn"
                  onClick={() => setActiveTab('goals')}
                >
                  <span className="quick-action-icon">🎯</span>
                  <span>Set Goals</span>
                </button>
                <button
                  className="quick-action-btn"
                  onClick={() => setActiveTab('settings')}
                >
                  <span className="quick-action-icon">⚙️</span>
                  <span>Settings</span>
                </button>

                <button
                  className="quick-action-btn"
                  onClick={() => setActiveTab('receipts')}
                >
                  <span className="quick-action-icon">🧾</span>
                  <span>Receipts</span>
                </button>
              </div>
            </section>

            {/* Overview cards */}
            <section className="overview-cards">
              <div className="overview-card overview-card--large overview-card--balance">
                <div>
                  <span className="overview-card-label">Balance</span>
                  <h3 className={total > 0 ? 'money-positive' : total < 0 ? 'money-negative' : ''}>₹{total.toLocaleString('en-IN')}</h3>
                  <p className="overview-card-text">Income - Expenses</p>
                </div>
                <div className="overview-card-icon">💰</div>
              </div>
              <div className="overview-card overview-card--income">
                <div>
                    <span className="overview-card-label">Total Income</span>
                  <h3 className="money-positive">₹{totalIncome.toLocaleString('en-IN')}</h3>
                  <p className="overview-card-text">All income recorded.</p>
                </div>
                <div className="overview-card-icon">💵</div>
              </div>
              <div className="overview-card overview-card--expenses">
                <div>
                  <span className="overview-card-label">Total Expenses</span>
                  <h3 className="money-negative">₹{totalExpense.toLocaleString('en-IN')}</h3>
                  <p className="overview-card-text">All expenses recorded.</p>
                </div>
                <div className="overview-card-icon">💸</div>
              </div>
              <div className="overview-card overview-card--month">
                <span className="overview-card-label">This month</span>
                <h3 className={monthTotal > 0 ? 'money-positive' : monthTotal < 0 ? 'money-negative' : ''}>₹{monthTotal.toLocaleString('en-IN')}</h3>
                <p className="overview-card-text">
                  {monthChange > 0 ? '↑' : '↓'} {Math.abs(monthChange).toFixed(1)}% from last month
                </p>
                <div className="overview-card-icon">📅</div>
              </div>
              <div className="overview-card overview-card--week">
                <span className="overview-card-label">This week</span>
                <h3 className={weeklyTotal > 0 ? 'money-positive' : weeklyTotal < 0 ? 'money-negative' : ''}>₹{weeklyTotal.toLocaleString('en-IN')}</h3>
                <p className="overview-card-text">Net this week (income - expenses).</p>
                <div className="overview-card-icon">📈</div>
              </div>
              <div className="overview-card overview-card--today">
                <span className="overview-card-label">Today</span>
                <h3 className={todayTotal > 0 ? 'money-positive' : todayTotal < 0 ? 'money-negative' : ''}>₹{todayTotal.toLocaleString('en-IN')}</h3>
                <p className="overview-card-text">Today's net balance.</p>
                <div className="overview-card-icon">☀️</div>
              </div>
              <div className="overview-card overview-card--average">
                <span className="overview-card-label">Average spend</span>
                <h3>₹{Math.round(averageExpense).toLocaleString('en-IN')}</h3>
                <p className="overview-card-text">Per transaction average.</p>
                <div className="overview-card-icon">📊</div>
              </div>
              <div className="overview-card overview-card--transactions">
                <span className="overview-card-label">Total transactions</span>
                <h3>{expenses.length}</h3>
                <p className="overview-card-text">All recorded expenses.</p>
                <div className="overview-card-icon">📝</div>
              </div>
            </section>

           

            {/* Recent Activity */}
            <section className="card recent-activity">
              <div className="card-header">
                <div className="activity-heading">
                  <span className="activity-heading-icon" aria-hidden="true">◷</span>
                  <div className="activity-heading-copy">
                    <h3>Recent Activity</h3>
                    <p>Your latest financial activity at a glance.</p>
                  </div>
                </div>
                <button
                  className="view-all-btn"
                  onClick={() => setActiveTab('transactions')}
                >
                  View All →
                </button>
              </div>
              {expenses.length === 0 ? (
                <div className="empty-activity">
                  <div className="empty-activity-icon">📊</div>
                  <h4>No transactions yet</h4>
                  <p>Start tracking your expenses to see activity here.</p>
                  <button
                    className="primary-btn"
                    onClick={() => setActiveTab('transactions')}
                  >
                    Add Your First Expense
                  </button>
                </div>
              ) : (
                <div className="activity-list">
                  {expenses.slice(0, 8).map((expense) => (
                    <div
                      key={expense._id}
                      className="activity-item"
                      onClick={() => navigate(`/transaction/${expense._id}`)}
                    >
                      <div className={`activity-icon ${expense.type === 'income' ? 'activity-icon--income' : `activity-icon--${expense.expenseType || 'other'}`}`}>
                        <TransactionIcon
                          title={expense.title}
                          category={expense.expenseType}
                          type={expense.type}
                        />
                      </div>
                      <div className="activity-content">
                        <div className="activity-title">{expense.title}</div>
                        <div className="activity-meta">
                          {expense.date}
                        </div>
                      </div>
                      <div className={`activity-amount ${expense.type === 'income' ? 'activity-amount--income' : 'activity-amount--expense'}`}>
                        {expense.type === 'income' ? '+' : '−'}₹{Number(expense.amount).toLocaleString('en-IN')}
                      </div>
                      <div className="activity-arrow">›</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        );
    }
  };

  return (
    <div className={`app-shell ${sidebarOpen ? 'sidebar-open' : ''} ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${activeTab === 'transactions' ? 'transactions-active' : ''} ${activeTab === 'receipts' ? 'receipts-active' : ''}`}>

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="sidebar-logo">
            <span className="sidebar-logo-icon">⬡</span>
            <span className="sidebar-logo-text">TrackMyCash</span>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed(collapsed => !collapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!sidebarCollapsed}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16m8-11-3 3 3 3" />
            </svg>
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              className={`sidebar-nav-item ${activeTab === item.id ? 'sidebar-nav-item--active' : ''}`}
              aria-label={item.label}
              title={sidebarCollapsed ? item.label : undefined}
              onClick={() => {
                setActiveTab(item.id);
                closeSidebar();
              }}
            >
              <span className="sidebar-nav-icon">{item.icon}</span>
              <span className="sidebar-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="sidebar-user-avatar" title={user.name || 'Account'}>
              {profilePictureUrl
                ? <img src={profilePictureUrl} alt="" />
                : user.name?.charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-info">
              <p className="sidebar-user-name">{user.name}</p>
              <p className="sidebar-user-email">{user.email || 'Logged in'}</p>
            </div>
            <button className="sidebar-logout-btn" onClick={handleLogout} title="Logout" aria-label="Logout">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <button
            className="sidebar-theme-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <span className="sidebar-theme-icon" aria-hidden="true">{theme === 'dark' ? '☼' : '☾'}</span>
            <span className="sidebar-theme-label">{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="dashboard">

        <header className="dashboard-header">
          <button className="hamburger-menu" onClick={() => setSidebarOpen(!sidebarOpen)} title="Toggle Menu">
            <span></span>
            <span></span>
            <span></span>
          </button>
          <div>
            <h2 className="dashboard-title">{PAGE_TITLES[activeTab]}</h2>
            <p className="welcome-text">
              {activeTab === 'transactions'
                ? 'All your recorded expenses in one place.'
                : activeTab === 'receipts'
                  ? 'View and manage your uploaded receipts.'
                : `Welcome back, ${user?.name || user?.email?.split('@')[0] || 'User'}`}
            </p>
          </div>
          <div className="dashboard-date">
            <span className="dashboard-date-dot" />
            {new Intl.DateTimeFormat('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
            }).format(new Date())}
          </div>
        </header>

        {sidebarOpen && <div className="sidebar-overlay" onClick={closeSidebar}></div>}

        {renderContent()}
        <BudgetToast
          notice={budgetToast}
          onDismiss={dismissBudgetToast}
          onOpenBudgets={openBudgetPage}
        />

      </div>
    </div>
  );
};

export default ExpenseTracker;