import Budget from '../models/Budget.js';
import Expense from '../models/Expense.js';
import { BUDGET_CATEGORIES } from '../constants/expenseCategories.js';

const isValidMonth = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(month || '');
const normalizeMoney = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const isNumericInput = value => (
  (typeof value === 'number' || typeof value === 'string' && value.trim() !== '')
  && Number.isFinite(Number(value))
);
const validLimit = value => isNumericInput(value) && Number(value) > 0;

const getStatus = (spent, limit, threshold) => {
  if (limit === null) return 'not-set';
  if (spent > limit) return 'over-budget';
  if (spent >= limit * threshold / 100) return 'near-limit';
  return 'on-track';
};

const getBudgetSummary = async (userId, month, budget) => {
  const expenses = await Expense.find({
    userId,
    type: 'expense',
    date: { $regex: `^${month}-` },
  });
  const spendingByCategory = new Map();
  let totalSpent = 0;

  for (const expense of expenses) {
    const amount = Number(expense.amount) || 0;
    totalSpent += amount;
    spendingByCategory.set(
      expense.expenseType,
      (spendingByCategory.get(expense.expenseType) || 0) + amount,
    );
  }

  totalSpent = normalizeMoney(totalSpent);
  const overallLimit = budget ? Number(budget.overallLimit) : null;
  const alertThreshold = budget ? Number(budget.alertThreshold) : 80;
  const categoryLimits = new Map(
    (budget?.categoryLimits || []).map(item => [item.category, Number(item.limit)]),
  );

  return {
    month,
    budget: budget ? {
      overallLimit,
      alertThreshold,
      categoryLimits: [...categoryLimits].map(([category, limit]) => ({ category, limit })),
    } : null,
    overall: {
      limit: overallLimit,
      spent: totalSpent,
      remaining: overallLimit === null ? null : normalizeMoney(overallLimit - totalSpent),
      percentage: overallLimit === null ? 0 : Math.round(totalSpent / overallLimit * 100),
      threshold: alertThreshold,
      status: getStatus(totalSpent, overallLimit, alertThreshold),
    },
    categories: BUDGET_CATEGORIES.map(category => {
      const spent = normalizeMoney(spendingByCategory.get(category) || 0);
      const limit = categoryLimits.has(category) ? categoryLimits.get(category) : null;
      return {
        category,
        limit,
        spent,
        remaining: limit === null ? null : normalizeMoney(limit - spent),
        percentage: limit === null ? 0 : Math.round(spent / limit * 100),
        status: getStatus(spent, limit, alertThreshold),
      };
    }),
  };
};

export const getMonthlyBudget = async (req, res) => {
  const { month } = req.params;
  if (!isValidMonth(month)) {
    return res.status(400).json({ message: 'Choose a valid month in YYYY-MM format.' });
  }

  try {
    const budget = await Budget.findOne({ userId: req.user.id, month });
    res.json(await getBudgetSummary(req.user.id, month, budget));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const saveMonthlyBudget = async (req, res) => {
  const { month } = req.params;
  const body = req.body || {};
  const overallLimit = normalizeMoney(body.overallLimit);
  const rawAlertThreshold = body.alertThreshold ?? 80;
  const alertThreshold = isNumericInput(rawAlertThreshold) ? Number(rawAlertThreshold) : NaN;

  if (!isValidMonth(month)) {
    return res.status(400).json({ message: 'Choose a valid month in YYYY-MM format.' });
  }
  if (!validLimit(body.overallLimit) || !Number.isFinite(overallLimit)) {
    return res.status(400).json({ message: 'The overall budget must be greater than zero.' });
  }
  if (!Number.isInteger(alertThreshold) || alertThreshold < 1 || alertThreshold > 99) {
    return res.status(400).json({ message: 'The warning threshold must be between 1% and 99%.' });
  }
  if (!Array.isArray(body.categoryLimits)) {
    return res.status(400).json({ message: 'Category limits must be provided as a list.' });
  }

  const seenCategories = new Set();
  const categoryLimits = [];
  for (const item of body.categoryLimits) {
    if (!item || !BUDGET_CATEGORIES.includes(item.category) || seenCategories.has(item.category)) {
      return res.status(400).json({ message: 'Choose each valid spending category no more than once.' });
    }
    if (!validLimit(item.limit)) {
      return res.status(400).json({ message: `Enter a valid limit for ${item.category}.` });
    }
    const limit = normalizeMoney(item.limit);
    if (!Number.isFinite(limit)) {
      return res.status(400).json({ message: `Enter a valid limit for ${item.category}.` });
    }
    seenCategories.add(item.category);
    categoryLimits.push({ category: item.category, limit });
  }

  if (
    categoryLimits.reduce((sum, item) => sum + Math.round(item.limit * 100), 0)
    > Math.round(overallLimit * 100)
  ) {
    return res.status(400).json({ message: 'Category limits cannot add up to more than the overall budget.' });
  }

  try {
    const budget = await Budget.findOneAndUpdate(
      { userId: req.user.id, month },
      { $set: { overallLimit, alertThreshold, categoryLimits } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.json(await getBudgetSummary(req.user.id, month, budget));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteMonthlyBudget = async (req, res) => {
  const { month } = req.params;
  if (!isValidMonth(month)) {
    return res.status(400).json({ message: 'Choose a valid month in YYYY-MM format.' });
  }

  try {
    const budget = await Budget.findOneAndDelete({ userId: req.user.id, month });
    if (!budget) return res.status(404).json({ message: 'No budget exists for this month.' });
    res.json(await getBudgetSummary(req.user.id, month, null));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
