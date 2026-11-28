import Expense from '../models/Expense.js';
import RecurringTransaction from '../models/RecurringTransaction.js';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isValidDateOnly = (value) => {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
};

const dateParts = (dateString) => dateString.split('-').map(Number);

const formatDate = (year, month, day) => (
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
);

const addDays = (dateString, days) => {
  const [year, month, day] = dateParts(dateString);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return formatDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
};

const daysInMonth = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

const monthOccurrence = (year, month, dayOfMonth) => (
  formatDate(year, month, Math.min(dayOfMonth, daysInMonth(year, month)))
);

const maxDate = (first, second) => (first > second ? first : second);

export const getLocalDate = (timeZone, now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const getFirstScheduledDateOnOrAfter = (rule, fromDate) => {
  const threshold = maxDate(rule.startDate, fromDate);

  if (rule.frequency === 'daily') return threshold;

  if (rule.frequency === 'weekly') {
    const [startYear, startMonth, startDay] = dateParts(rule.startDate);
    const [targetYear, targetMonth, targetDay] = dateParts(threshold);
    const start = Date.UTC(startYear, startMonth - 1, startDay);
    const target = Date.UTC(targetYear, targetMonth - 1, targetDay);
    const daysSinceStart = Math.max(0, Math.round((target - start) / 86_400_000));
    return addDays(rule.startDate, Math.ceil(daysSinceStart / 7) * 7);
  }

  if (rule.frequency === 'monthly') {
    let [year, month] = dateParts(threshold);
    let candidate = monthOccurrence(year, month, rule.dayOfMonth);
    if (candidate < threshold) {
      if (month === 12) {
        year += 1;
        month = 1;
      } else {
        month += 1;
      }
      candidate = monthOccurrence(year, month, rule.dayOfMonth);
    }
    return candidate;
  }

  const [, startMonth] = dateParts(rule.startDate);
  let [year] = dateParts(threshold);
  let candidate = monthOccurrence(year, startMonth, rule.dayOfMonth);
  if (candidate < threshold) candidate = monthOccurrence(year + 1, startMonth, rule.dayOfMonth);
  return candidate;
};

export const getNextScheduledDate = (rule, previousDate) => {
  if (rule.frequency === 'daily') return addDays(previousDate, 1);
  if (rule.frequency === 'weekly') return addDays(previousDate, 7);

  const [year, month] = dateParts(previousDate);
  if (rule.frequency === 'monthly') {
    const nextMonth = new Date(Date.UTC(year, month, 1));
    return monthOccurrence(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, rule.dayOfMonth);
  }

  const [, startMonth] = dateParts(rule.startDate);
  return monthOccurrence(year + 1, startMonth, rule.dayOfMonth);
};

const isDuplicateOccurrence = (error) => (
  error?.code === 11000 && Boolean(error.keyPattern?.recurringOccurrenceId)
);

const processRule = async (ruleId, userId, now) => {
  while (true) {
    const rule = await RecurringTransaction.findOne({ _id: ruleId, userId, status: 'active' });
    if (!rule) return;

    const scheduledDate = rule.nextRunDate
      || getFirstScheduledDateOnOrAfter(rule, rule.startDate);
    const today = getLocalDate(rule.timeZone, now);
    if (!scheduledDate) return;

    if (rule.endDate && scheduledDate > rule.endDate) {
      await RecurringTransaction.updateOne(
        { _id: ruleId, userId, status: 'active', nextRunDate: scheduledDate },
        { $set: { status: 'completed', nextRunDate: null } },
      );
      return;
    }
    if (scheduledDate > today) return;

    const occurrenceId = `${ruleId.toString()}:${scheduledDate}`;
    try {
      await Expense.create({
        userId,
        title: rule.title,
        amount: rule.amount,
        date: scheduledDate,
        type: rule.type,
        expenseType: rule.expenseType,
        recurringRuleId: ruleId,
        recurringOccurrenceId: occurrenceId,
      });
    } catch (error) {
      if (!isDuplicateOccurrence(error)) throw error;
    }

    const followingDate = getNextScheduledDate(rule, scheduledDate);
    const finished = Boolean(rule.endDate && followingDate > rule.endDate);
    const result = await RecurringTransaction.updateOne(
      { _id: ruleId, userId, status: 'active', nextRunDate: scheduledDate },
      { $set: { nextRunDate: finished ? null : followingDate, status: finished ? 'completed' : 'active' } },
    );

    if (result.matchedCount === 0) continue;
    if (finished) return;
  }
};

export const processDueRecurringTransactions = async (userId, now = new Date()) => {
  const rules = await RecurringTransaction.find({ userId, status: 'active' });
  await Promise.all(rules.map(rule => processRule(rule._id, userId, now)));
};

export const processAllDueRecurringTransactions = async (now = new Date()) => {
  const rules = await RecurringTransaction.find({ status: 'active' });
  await Promise.all(rules.map(rule => processRule(rule._id, rule.userId, now)));
};

let schedulerTimer;
let schedulerRunning = false;

export const startRecurringTransactionScheduler = () => {
  if (schedulerTimer) return schedulerTimer;

  const run = async () => {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      await processAllDueRecurringTransactions();
    } catch (error) {
      console.error('Recurring transaction scheduler failed:', error);
    } finally {
      schedulerRunning = false;
    }
  };

  void run();
  schedulerTimer = setInterval(run, 60_000);
  schedulerTimer.unref?.();
  return schedulerTimer;
};
