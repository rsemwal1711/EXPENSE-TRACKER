import { useEffect, useRef, useState } from 'react';
import './Chatbot.css';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? 'http://localhost:4000'
    : 'https://expense-tracker-backend-1ttg.onrender.com');

const formatCurrency = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const getCategory = (expense) =>
  expense.expenseType || expense.category || expense.title || 'Other';

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const expensesRef = useRef([]);
  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'assistant',
      text: 'Hi! I’m your TrackMyCash assistant. Ask me about your spending or how to use the website.',
    },
  ]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (typeof messagesEndRef.current?.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const loadExpenses = async () => {
    const user = getStoredUser();
    const userId = user?._id || user?.id;
    const token = localStorage.getItem('token');

    if (!userId || !token) {
      expensesRef.current = [];
      setExpenses([]);
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/expenses/${userId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error('Could not load your transactions.');
      const data = await response.json();
      expensesRef.current = Array.isArray(data) ? data : [];
      setExpenses(expensesRef.current);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { id: Date.now(), role: 'assistant', text: error.message },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleOpen = () => {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) loadExpenses();
  };

  const buildAnswer = (question) => {
    const text = question.toLowerCase();
    const user = getStoredUser();
    if (!user) {
      if (text.includes('add') && text.includes('transaction')) {
        return 'Sign in to add and manage transactions. Once signed in, open Transactions and use the Add Transaction button.';
      }
      if (text.includes('budget')) {
        return 'Budgets help you set monthly spending limits. Sign in to create and track a budget.';
      }
      if (text.includes('goal')) {
        return 'Savings goals help you plan for future purchases. Sign in to create a goal and add money toward it.';
      }
      return 'Please sign in to use your personal transaction summaries and financial insights.';
    }

    const data = expensesRef.current;
    const incomeItems = data.filter((expense) => expense.type === 'income');
    const expenseItems = data.filter((expense) => expense.type !== 'income');
    const income = incomeItems.reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0,
    );
    const expenseTotal = expenseItems.reduce(
      (sum, expense) => sum + Number(expense.amount || 0),
      0,
    );
    const now = new Date();

    const inPeriod = (expense, period) => {
      const date = new Date(expense.date);
      if (Number.isNaN(date.getTime())) return false;
      if (period === 'today') {
        return date.toDateString() === now.toDateString();
      }
      if (period === 'month') {
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
      }
      if (period === 'year') {
        return date.getFullYear() === now.getFullYear();
      }
      if (period === 'week') {
        const weekStart = new Date(now);
        weekStart.setHours(0, 0, 0, 0);
        weekStart.setDate(now.getDate() - now.getDay());
        return date >= weekStart && date <= now;
      }
      return false;
    };

    const periodTotal = (period) => expenseItems
      .filter((expense) => inPeriod(expense, period))
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    const monthlyItems = expenseItems.filter((expense) => inPeriod(expense, 'month'));
    const monthlyIncome = incomeItems
      .filter((expense) => inPeriod(expense, 'month'))
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

    if (text.includes('today') && (text.includes('spend') || text.includes('expense'))) {
      return `You spent ${formatCurrency(periodTotal('today'))} today.`;
    }
    if (text.includes('week') && (text.includes('spend') || text.includes('expense'))) {
      return `You spent ${formatCurrency(periodTotal('week'))} so far this week.`;
    }
    if (text.includes('year') && (text.includes('spend') || text.includes('expense'))) {
      return `You spent ${formatCurrency(periodTotal('year'))} during this year.`;
    }
    if (
      text.includes('month') &&
      (text.includes('spend') || text.includes('expense') || text.includes('monthly'))
    ) {
      return `You have spent ${formatCurrency(periodTotal('month'))} this month.`;
    }

    if (text.includes('highest') || text.includes('largest') || text.includes('biggest')) {
      if (text.includes('income')) {
        const highest = incomeItems.sort((a, b) => Number(b.amount) - Number(a.amount))[0];
        return highest
          ? `Your highest income transaction is ${highest.title || 'Income'} at ${formatCurrency(highest.amount)}.`
          : 'You do not have any income transactions recorded.';
      }
      const highest = expenseItems.sort((a, b) => Number(b.amount) - Number(a.amount))[0];
      return highest
        ? `Your highest expense is ${highest.title || getCategory(highest)} at ${formatCurrency(highest.amount)}.`
        : 'You do not have any expense transactions recorded.';
    }

    if (text.includes('lowest') || text.includes('smallest') || text.includes('minimum')) {
      const lowest = expenseItems.sort((a, b) => Number(a.amount) - Number(b.amount))[0];
      return lowest
        ? `Your lowest expense is ${lowest.title || getCategory(lowest)} at ${formatCurrency(lowest.amount)}.`
        : 'You do not have any expense transactions recorded.';
    }

    if (text.includes('average') && (text.includes('expense') || text.includes('spending'))) {
      const average = expenseItems.length ? expenseTotal / expenseItems.length : 0;
      return `Your average expense is ${formatCurrency(average)} across ${expenseItems.length} expense transactions.`;
    }

    if (text.includes('how many') || text.includes('number of') || text.includes('transaction count')) {
      const countIncome = text.includes('income');
      const countExpense = text.includes('expense') || text.includes('spending');
      if (countIncome) return `You have ${incomeItems.length} income transaction${incomeItems.length === 1 ? '' : 's'}.`;
      if (countExpense) return `You have ${expenseItems.length} expense transaction${expenseItems.length === 1 ? '' : 's'}.`;
      return `You have ${data.length} total transaction${data.length === 1 ? '' : 's'} recorded.`;
    }

    if (text.includes('recent') || text.includes('latest') || text.includes('last transaction')) {
      const recent = [...data].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      if (!recent) return 'You do not have any transactions recorded yet.';
      return `Your latest transaction is ${recent.title || getCategory(recent)}, ${recent.type === 'income' ? 'income' : 'expense'} of ${formatCurrency(recent.amount)} on ${new Date(recent.date).toLocaleDateString('en-IN')}.`;
    }

    if (text.includes('top category') || text.includes('highest category') || text.includes('most spent')) {
      const totalsByCategory = monthlyItems.reduce((totals, expense) => {
        const category = getCategory(expense);
        totals[category] = (totals[category] || 0) + Number(expense.amount || 0);
        return totals;
      }, {});
      const topCategory = Object.entries(totalsByCategory).sort((a, b) => b[1] - a[1])[0];
      return topCategory
        ? `This month, you spent the most on ${topCategory[0]}: ${formatCurrency(topCategory[1])}.`
        : 'There are no categorized expenses recorded for this month yet.';
    }

    const categoryMatch = expenseItems.find((expense) =>
      text.includes(getCategory(expense).toLowerCase()) ||
      text.includes((expense.title || '').toLowerCase())
    );
    if (
      categoryMatch &&
      (text.includes('spend') || text.includes('spent') || text.includes('expense') || text.includes('how much'))
    ) {
      const label = getCategory(categoryMatch);
      const total = expenseItems
        .filter((expense) =>
          getCategory(expense).toLowerCase() === label.toLowerCase() ||
          (expense.title || '').toLowerCase() === (categoryMatch.title || '').toLowerCase()
        )
        .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
      return `You have spent ${formatCurrency(total)} on ${label}.`;
    }

    if (text.includes('compare') || (text.includes('income') && text.includes('expense'))) {
      return `You recorded ${formatCurrency(income)} in income and ${formatCurrency(expenseTotal)} in expenses. Your net is ${formatCurrency(income - expenseTotal)}.`;
    }
    if (text.includes('balance') || text.includes('left') || text.includes('remaining')) {
      return `Your recorded balance is ${formatCurrency(income - expenseTotal)}.`;
    }
    if (text.includes('total spent') || text.includes('spending') || text.includes('expenses') || text.includes('spent')) {
      return `Your total recorded expenses are ${formatCurrency(expenseTotal)}.`;
    }
    if (text.includes('income')) {
      return `Your total recorded income is ${formatCurrency(income)}. This month, income is ${formatCurrency(monthlyIncome)}.`;
    }
    if (text.includes('add') && text.includes('transaction')) {
      return 'Open Transactions from the sidebar, then choose Add Transaction. Enter a title, amount, date, and category, then save.';
    }
    if (text.includes('budget')) {
      return 'Open Budgets from the sidebar to set an overall monthly limit or category limits. Your budget overview will show how much remains.';
    }
    if (text.includes('goal')) {
      return 'Open Goals from the sidebar to create a savings goal, add savings, and track your progress.';
    }
    if (text.includes('receipt')) {
      return 'Open Receipts from the sidebar to upload or review a receipt and keep it with your records.';
    }

    return 'I currently have no knowledge about that.';
  };

  const sendMessage = (question) => {
    const trimmed = question.trim();
    if (!trimmed) return;

    setMessages((current) => [
      ...current,
      { id: Date.now(), role: 'user', text: trimmed },
    ]);
    setInput('');

    const token = localStorage.getItem('token');
    if (!token) {
      window.setTimeout(() => {
        setMessages((current) => [
          ...current,
          {
            id: Date.now() + 1,
            role: 'assistant',
            text: 'Please sign in to use the TrackMyCash assistant.',
          },
        ]);
      }, 250);
      return;
    }

    window.setTimeout(async () => {
      try {
        setLoading(true);
        const response = await fetch(`${API_BASE}/chatbot/message`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: trimmed }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'I currently have no knowledge about that.');

        setMessages((current) => [
          ...current,
          {
            id: Date.now() + 1,
            role: 'assistant',
            text: data.answer || 'I currently have no knowledge about that.',
          },
        ]);
      } catch (error) {
        setMessages((current) => [
          ...current,
          {
            id: Date.now() + 1,
            role: 'assistant',
            text: error.message || 'I currently have no knowledge about that.',
          },
        ]);
      } finally {
        setLoading(false);
      }
    }, 250);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const suggestions = [
    'How much did I spend this month?',
    'What is my balance?',
    'What is my top category?',
  ];

  return (
    <div className="chatbot-root">
      {open && (
        <section className="chatbot-window" aria-label="Chat assistant">
          <header className="chatbot-header">
            <div className="chatbot-avatar" aria-hidden="true">T</div>
            <div className="chatbot-heading">
              <strong>TrackMyCash Assistant</strong>
              <span><i aria-hidden="true" /> Online</span>
            </div>
            <button
              className="chatbot-close"
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
            >
              ×
            </button>
          </header>

          <div className="chatbot-messages" aria-live="polite">
            {messages.map((message) => (
              <div
                className={`chatbot-message chatbot-message--${message.role}`}
                key={message.id}
              >
                {message.text}
              </div>
            ))}
            {loading && (
              <div className="chatbot-message chatbot-message--assistant chatbot-loading">
                Checking your transactions…
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {messages.length === 1 && (
            <div className="chatbot-suggestions" aria-label="Suggested questions">
              {suggestions.map((suggestion) => (
                <button
                  type="button"
                  key={suggestion}
                  onClick={() => sendMessage(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form className="chatbot-form" onSubmit={handleSubmit}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about your expenses..."
              aria-label="Chat message"
            />
            <button type="submit" aria-label="Send message" disabled={!input.trim()}>
              <span aria-hidden="true">➤</span>
            </button>
          </form>
        </section>
      )}

      <button
        className={`chatbot-launcher ${open ? 'chatbot-launcher--open' : ''}`}
        type="button"
        onClick={toggleOpen}
        aria-label={open ? 'Close chat assistant' : 'Open chat assistant'}
        aria-expanded={open}
      >
        {open ? (
          <span aria-hidden="true">×</span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 11.6c0 4-3.6 7.2-8 7.2-1 0-2-.2-2.9-.5L5 20l1.2-3.4c-1.3-1.3-2-3-2-4.9 0-4 3.6-7.2 8-7.2s7.8 3.1 7.8 7.1Z" />
            <circle cx="9" cy="11.5" r=".8" />
            <circle cx="12" cy="11.5" r=".8" />
            <circle cx="15" cy="11.5" r=".8" />
          </svg>
        )}
      </button>
    </div>
  );
}
