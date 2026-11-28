import { EXPENSE_CATEGORIES } from '../constants/expenseCategories.js';
import Expense from '../models/Expense.js';
import RecurringTransaction from '../models/RecurringTransaction.js';
import {
  getFirstScheduledDateOnOrAfter,
  getLocalDate,
  isValidDateOnly,
  processDueRecurringTransactions,
} from '../services/recurringTransactionService.js';

const FREQUENCIES = new Set(['daily', 'weekly', 'monthly', 'yearly']);
const STATUSES = new Set(['active', 'paused']);
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

const isValidTimeZone = (timeZone) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
};

const normalizeRule = (body, existing = {}) => {
  const input = body && typeof body === 'object' ? body : {};
  const title = String(input.title ?? existing.title ?? '').trim();
  const amount = Number(input.amount ?? existing.amount);
  const type = input.type ?? existing.type;
  const expenseType = input.expenseType ?? existing.expenseType;
  const frequency = input.frequency ?? existing.frequency;
  const startDate = input.startDate ?? existing.startDate;
  const timeZone = input.timeZone ?? existing.timeZone ?? 'UTC';
  const status = input.status ?? existing.status ?? 'active';
  const endDate = Object.prototype.hasOwnProperty.call(input, 'endDate')
    ? input.endDate || null
    : existing.endDate || null;

  if (!title || title.length > 100) return { error: 'Enter a title with no more than 100 characters.' };
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'Amount must be greater than zero.' };
  if (!['expense', 'income'].includes(type)) return { error: 'Choose a valid transaction type.' };
  if (!EXPENSE_CATEGORIES.includes(expenseType)) return { error: 'Choose a valid category.' };
  if (!FREQUENCIES.has(frequency)) return { error: 'Choose a valid frequency.' };
  if (!isValidDateOnly(startDate)) return { error: 'Enter a valid start date.' };
  if (endDate && (!isValidDateOnly(endDate) || endDate < startDate)) {
    return { error: 'End date must be a valid date on or after the start date.' };
  }
  if (!isValidTimeZone(timeZone)) return { error: 'Choose a valid time zone.' };
  if (!STATUSES.has(status)) return { error: 'Choose Active or Paused status.' };

  let dayOfMonth = null;
  if (frequency === 'monthly' || frequency === 'yearly') {
    dayOfMonth = Number(input.dayOfMonth ?? existing.dayOfMonth ?? Number(startDate.slice(-2)));
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
      return { error: 'Repeat day must be between 1 and 31.' };
    }
  }

  return {
    value: {
      title,
      amount: Math.round(amount * 100) / 100,
      type,
      expenseType,
      frequency,
      startDate,
      dayOfMonth,
      endDate,
      timeZone,
      status,
    },
  };
};

const getNextRunDate = (rule, fromDate) => {
  const nextRunDate = getFirstScheduledDateOnOrAfter(rule, fromDate);
  return rule.endDate && nextRunDate > rule.endDate ? null : nextRunDate;
};

export const getRecurringTransactions = async (req, res) => {
  try {
    await processDueRecurringTransactions(req.user.id);

    const [rules, generatedTransactions] = await Promise.all([
      RecurringTransaction.find({
        userId: req.user.id,
        status: { $in: ['active', 'paused', 'completed'] },
      }),
      Expense.find({
        userId: req.user.id,
        recurringOccurrenceId: { $exists: true },
      }),
    ]);

    rules.sort((first, second) => String(first.nextRunDate || '').localeCompare(String(second.nextRunDate || '')));
    generatedTransactions.sort((first, second) => (
      String(second.date).localeCompare(String(first.date))
      || new Date(second.createdAt) - new Date(first.createdAt)
    ));

    res.json({
      recurringTransactions: rules,
      generatedTransactions: generatedTransactions.slice(0, 20),
    });
  } catch (error) {
    console.error('Failed to load recurring transactions:', error);
    res.status(500).json({ message: 'Unable to load recurring transactions.' });
  }
};

export const createRecurringTransaction = async (req, res) => {
  const normalized = normalizeRule(req.body);
  if (normalized.error) return res.status(400).json({ message: normalized.error });

  try {
    const rule = normalized.value;
    let status = rule.status;
    const nextRunDate = getNextRunDate(
      rule,
      getFirstScheduledDateOnOrAfter(rule, rule.startDate),
    );
    if (!nextRunDate) status = 'completed';

    const recurringTransaction = await RecurringTransaction.create({
      ...rule,
      status,
      nextRunDate,
      userId: req.user.id,
    });

    if (status === 'active') await processDueRecurringTransactions(req.user.id);
    const savedRule = await RecurringTransaction.findOne({
      _id: recurringTransaction._id,
      userId: req.user.id,
    });
    res.status(201).json({ recurringTransaction: savedRule || recurringTransaction });
  } catch (error) {
    console.error('Failed to create recurring transaction:', error);
    res.status(500).json({ message: 'Unable to create recurring transaction.' });
  }
};

export const updateRecurringTransaction = async (req, res) => {
  if (!OBJECT_ID_PATTERN.test(req.params.id)) {
    return res.status(404).json({ message: 'Recurring transaction not found.' });
  }

  try {
    const current = await RecurringTransaction.findOne({
      _id: req.params.id,
      userId: req.user.id,
      status: { $in: ['active', 'paused'] },
    });
    if (!current) return res.status(404).json({ message: 'Recurring transaction not found.' });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const normalized = normalizeRule(body, current.toObject ? current.toObject() : current);
    if (normalized.error) return res.status(400).json({ message: normalized.error });

    const next = normalized.value;
    const timingFields = ['frequency', 'startDate', 'dayOfMonth', 'endDate', 'timeZone'];
    const timingChanged = timingFields.some(field => (
      Object.prototype.hasOwnProperty.call(body, field)
      && String(next[field] ?? '') !== String(current[field] ?? '')
    ));
    const resumed = current.status === 'paused' && next.status === 'active';
    let nextRunDate = current.nextRunDate;

    if (timingChanged || resumed) {
      const today = getLocalDate(next.timeZone);
      nextRunDate = getNextRunDate(next, today > next.startDate ? today : next.startDate);
    }

    const status = nextRunDate === null && next.status === 'active'
      ? 'completed'
      : next.status;
    const recurringTransaction = await RecurringTransaction.findOneAndUpdate(
      {
        _id: req.params.id,
        userId: req.user.id,
        status: { $in: ['active', 'paused'] },
      },
      { $set: { ...next, status, nextRunDate } },
      { new: true, runValidators: true },
    );
    if (!recurringTransaction) return res.status(404).json({ message: 'Recurring transaction not found.' });

    if (recurringTransaction.status === 'active') await processDueRecurringTransactions(req.user.id);
    res.json({ recurringTransaction });
  } catch (error) {
    console.error('Failed to update recurring transaction:', error);
    res.status(500).json({ message: 'Unable to update recurring transaction.' });
  }
};

export const deleteRecurringTransaction = async (req, res) => {
  if (!OBJECT_ID_PATTERN.test(req.params.id)) {
    return res.status(404).json({ message: 'Recurring transaction not found.' });
  }

  try {
    const deleted = await RecurringTransaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
      status: { $in: ['active', 'paused', 'completed'] },
    });
    if (!deleted) return res.status(404).json({ message: 'Recurring transaction not found.' });

    res.json({ message: 'Recurring transaction deleted. Already generated transactions were kept.' });
  } catch (error) {
    console.error('Failed to delete recurring transaction:', error);
    res.status(500).json({ message: 'Unable to delete recurring transaction.' });
  }
};
