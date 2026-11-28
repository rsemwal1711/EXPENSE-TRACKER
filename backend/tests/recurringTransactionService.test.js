import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockExpense = vi.hoisted(() => ({
  create: vi.fn(),
}));

const mockRecurringTransaction = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  updateOne: vi.fn(),
}));

vi.mock('../models/Expense.js', () => ({ default: mockExpense }));
vi.mock('../models/RecurringTransaction.js', () => ({ default: mockRecurringTransaction }));

const {
  getFirstScheduledDateOnOrAfter,
  getLocalDate,
  getNextScheduledDate,
  isValidDateOnly,
  processDueRecurringTransactions,
} = await import('../services/recurringTransactionService.js');

const makeRule = (overrides = {}) => ({
  _id: 'recurring-rule-id',
  userId: 'user-id',
  title: 'Monthly Salary',
  amount: 40000,
  type: 'income',
  expenseType: 'salary',
  frequency: 'monthly',
  startDate: '2024-01-01',
  dayOfMonth: 1,
  endDate: null,
  timeZone: 'UTC',
  nextRunDate: '2024-01-01',
  status: 'active',
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockExpense.create.mockResolvedValue({});
});

describe('recurring transaction scheduling', () => {
  it('generates due monthly income and advances the rule using the scheduled dates', async () => {
    const rule = makeRule({ dayOfMonth: 31, nextRunDate: '2024-01-31' });
    mockRecurringTransaction.find.mockResolvedValue([rule]);
    mockRecurringTransaction.findOne.mockImplementation(async () => ({ ...rule }));
    mockRecurringTransaction.updateOne.mockImplementation(async (filter, update) => {
      if (rule.nextRunDate !== filter.nextRunDate || rule.status !== filter.status) return { matchedCount: 0 };
      Object.assign(rule, update.$set);
      return { matchedCount: 1 };
    });

    await processDueRecurringTransactions('user-id', new Date('2024-03-01T12:00:00.000Z'));

    expect(mockExpense.create).toHaveBeenCalledTimes(2);
    expect(mockExpense.create).toHaveBeenNthCalledWith(1, expect.objectContaining({
      userId: 'user-id',
      title: 'Monthly Salary',
      amount: 40000,
      type: 'income',
      expenseType: 'salary',
      date: '2024-01-31',
      recurringOccurrenceId: 'recurring-rule-id:2024-01-31',
    }));
    expect(mockExpense.create).toHaveBeenNthCalledWith(2, expect.objectContaining({
      date: '2024-02-29',
      recurringOccurrenceId: 'recurring-rule-id:2024-02-29',
    }));
    expect(rule.nextRunDate).toBe('2024-03-31');
  });

  it('treats a duplicate occurrence as already processed', async () => {
    const rule = makeRule({ frequency: 'daily', dayOfMonth: null, nextRunDate: '2024-01-01' });
    const duplicateError = new Error('Duplicate occurrence');
    duplicateError.code = 11000;
    duplicateError.keyPattern = { recurringOccurrenceId: 1 };
    mockExpense.create.mockRejectedValueOnce(duplicateError);
    mockRecurringTransaction.find.mockResolvedValue([rule]);
    mockRecurringTransaction.findOne.mockImplementation(async () => ({ ...rule }));
    mockRecurringTransaction.updateOne.mockImplementation(async (filter, update) => {
      if (rule.nextRunDate !== filter.nextRunDate) return { matchedCount: 0 };
      Object.assign(rule, update.$set);
      return { matchedCount: 1 };
    });

    await processDueRecurringTransactions('user-id', new Date('2024-01-01T12:00:00.000Z'));

    expect(mockExpense.create).toHaveBeenCalledTimes(1);
    expect(rule.nextRunDate).toBe('2024-01-02');
  });

  it('uses the rule time zone to determine its current calendar date', () => {
    expect(getLocalDate('Asia/Kolkata', new Date('2024-01-01T20:00:00.000Z'))).toBe('2024-01-02');
  });

  it('accepts only real ISO calendar dates', () => {
    expect(isValidDateOnly('2024-02-29')).toBe(true);
    expect(isValidDateOnly('2023-02-29')).toBe(false);
    expect(isValidDateOnly('2024-2-09')).toBe(false);
  });

  it('clamps a monthly day to the last day of short months without losing the requested day', () => {
    const rule = makeRule({ startDate: '2024-01-31', dayOfMonth: 31 });
    expect(getFirstScheduledDateOnOrAfter(rule, rule.startDate)).toBe('2024-01-31');
    expect(getNextScheduledDate(rule, '2024-01-31')).toBe('2024-02-29');
    expect(getNextScheduledDate(rule, '2024-02-29')).toBe('2024-03-31');
  });
});
