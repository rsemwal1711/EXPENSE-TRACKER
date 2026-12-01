export const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV
  ? 'http://localhost:4000'
  : 'https://expense-tracker-backend-1ttg.onrender.com');

export const BUDGET_CATEGORIES = [
  ['grocery', 'Groceries'],
  ['electronics', 'Electronics'],
  ['food', 'Food & dining'],
  ['transport', 'Transport'],
  ['entertainment', 'Entertainment'],
  ['utilities', 'Utilities'],
  ['healthcare', 'Healthcare'],
  ['education', 'Education'],
  ['shopping', 'Shopping'],
  ['rent', 'Rent'],
  ['bills', 'Bills'],
  ['subscriptions', 'Subscriptions'],
  ['investments', 'Investments'],
  ['other', 'Other'],
];

export const getLocalMonth = (date = new Date()) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

export const formatCurrency = amount => `₹${Number(amount || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})}`;

export const requestBudget = async (month, { method = 'GET', body } = {}) => {
  const response = await fetch(`${API_BASE}/budgets/${month}`, {
    method,
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token')}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('The Budgets API returned an unexpected response. Check that the updated backend is running.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load the budget.');
  return data;
};
