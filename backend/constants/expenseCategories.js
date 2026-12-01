export const EXPENSE_CATEGORIES = [
  'grocery',
  'electronics',
  'food',
  'transport',
  'entertainment',
  'utilities',
  'healthcare',
  'education',
  'shopping',
  'salary',
  'rent',
  'bills',
  'subscriptions',
  'investments',
  'other',
];

export const BUDGET_CATEGORIES = EXPENSE_CATEGORIES.filter(category => category !== 'salary');
