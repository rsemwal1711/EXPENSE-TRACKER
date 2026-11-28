import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockExpense = vi.hoisted(() => ({ find: vi.fn() }));
const mockRecurringTransaction = vi.hoisted(() => ({
  create: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
}));
const mockService = vi.hoisted(() => ({
  getFirstScheduledDateOnOrAfter: vi.fn((rule, fromDate) => fromDate),
  getLocalDate: vi.fn(() => '2026-11-28'),
  isValidDateOnly: vi.fn((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)),
  processDueRecurringTransactions: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../models/Expense.js', () => ({ default: mockExpense }));
vi.mock('../models/RecurringTransaction.js', () => ({ default: mockRecurringTransaction }));
vi.mock('../services/recurringTransactionService.js', () => mockService);

const {
  createRecurringTransaction,
  deleteRecurringTransaction,
  getRecurringTransactions,
  updateRecurringTransaction,
} = await import('../controllers/recurringTransactionController.js');

const ruleId = '64b000000000000000000001';
const response = () => {
  const res = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

const request = ({ body = {}, id = ruleId } = {}) => ({
  body,
  params: { id },
  user: { id: 'user-id' },
});

const makeRule = (overrides = {}) => ({
  _id: ruleId,
  userId: 'user-id',
  title: 'Monthly Salary',
  amount: 40000,
  type: 'income',
  expenseType: 'salary',
  frequency: 'monthly',
  startDate: '2026-11-01',
  dayOfMonth: 1,
  endDate: null,
  timeZone: 'UTC',
  nextRunDate: '2026-12-01',
  status: 'active',
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  mockService.getFirstScheduledDateOnOrAfter.mockImplementation((rule, fromDate) => fromDate);
  mockService.getLocalDate.mockReturnValue('2026-11-28');
  mockService.isValidDateOnly.mockImplementation(value => /^\d{4}-\d{2}-\d{2}$/.test(value));
  mockService.processDueRecurringTransactions.mockResolvedValue(undefined);
});

describe('recurring transaction management', () => {
  it('creates a validated rule for the authenticated user and triggers due processing', async () => {
    const created = makeRule({ nextRunDate: '2026-11-01' });
    mockRecurringTransaction.create.mockResolvedValue(created);
    mockRecurringTransaction.findOne.mockResolvedValue(created);
    const res = response();

    await createRecurringTransaction(request({
      body: {
        title: ' Monthly Salary ',
        amount: 40000,
        type: 'income',
        expenseType: 'salary',
        frequency: 'monthly',
        startDate: '2026-11-01',
        dayOfMonth: 1,
        timeZone: 'UTC',
      },
    }), res);

    expect(mockRecurringTransaction.create).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'user-id',
      title: 'Monthly Salary',
      amount: 40000,
      type: 'income',
      expenseType: 'salary',
      frequency: 'monthly',
      dayOfMonth: 1,
      nextRunDate: '2026-11-01',
    }));
    expect(mockService.processDueRecurringTransactions).toHaveBeenCalledWith('user-id');
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('rejects invalid amounts before writing a rule', async () => {
    const res = response();

    await createRecurringTransaction(request({
      body: {
        title: 'Monthly Salary',
        amount: 0,
        type: 'income',
        expenseType: 'salary',
        frequency: 'monthly',
        startDate: '2026-11-01',
        dayOfMonth: 1,
        timeZone: 'UTC',
      },
    }), res);

    expect(mockRecurringTransaction.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('updates the amount on the same rule without resetting its next date', async () => {
    const current = makeRule();
    mockRecurringTransaction.findOne.mockResolvedValue(current);
    mockRecurringTransaction.findOneAndUpdate.mockResolvedValue({ ...current, amount: 45000 });
    const res = response();

    await updateRecurringTransaction(request({ body: { amount: 45000 } }), res);

    expect(mockRecurringTransaction.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ _id: ruleId, userId: 'user-id' }),
      { $set: expect.objectContaining({ amount: 45000, nextRunDate: '2026-12-01' }) },
      { new: true, runValidators: true },
    );
    expect(mockService.processDueRecurringTransactions).toHaveBeenCalledWith('user-id');
  });

  it('allows clearing an optional end date when editing a rule', async () => {
    const current = makeRule({ endDate: '2026-12-31' });
    mockRecurringTransaction.findOne.mockResolvedValue(current);
    mockRecurringTransaction.findOneAndUpdate.mockResolvedValue({ ...current, endDate: null });
    const res = response();

    await updateRecurringTransaction(request({ body: { endDate: null } }), res);

    expect(mockRecurringTransaction.findOneAndUpdate).toHaveBeenCalledWith(
      expect.any(Object),
      { $set: expect.objectContaining({ endDate: null }) },
      expect.any(Object),
    );
  });

  it('pauses and resumes a rule without creating another rule', async () => {
    const current = makeRule();
    mockRecurringTransaction.findOne.mockResolvedValue(current);
    mockRecurringTransaction.findOneAndUpdate.mockResolvedValue({ ...current, status: 'paused' });
    const pauseResponse = response();

    await updateRecurringTransaction(request({ body: { status: 'paused' } }), pauseResponse);

    expect(mockRecurringTransaction.findOneAndUpdate).toHaveBeenCalledWith(
      expect.any(Object),
      { $set: expect.objectContaining({ status: 'paused', nextRunDate: '2026-12-01' }) },
      expect.any(Object),
    );
    expect(mockRecurringTransaction.create).not.toHaveBeenCalled();

    mockRecurringTransaction.findOne.mockResolvedValue(makeRule({ status: 'paused' }));
    mockRecurringTransaction.findOneAndUpdate.mockResolvedValue({ ...current, status: 'active' });
    const resumeResponse = response();
    await updateRecurringTransaction(request({ body: { status: 'active' } }), resumeResponse);

    expect(mockRecurringTransaction.findOneAndUpdate).toHaveBeenLastCalledWith(
      expect.any(Object),
      { $set: expect.objectContaining({ status: 'active' }) },
      expect.any(Object),
    );
    expect(mockService.processDueRecurringTransactions).toHaveBeenCalled();
  });

  it('deletes only the authenticated user’s recurring rule', async () => {
    mockRecurringTransaction.findOneAndDelete.mockResolvedValue(makeRule());
    const res = response();

    await deleteRecurringTransaction(request(), res);

    expect(mockRecurringTransaction.findOneAndDelete).toHaveBeenCalledWith({
      _id: ruleId,
      userId: 'user-id',
      status: { $in: ['active', 'paused', 'completed'] },
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining('generated transactions were kept'),
    }));
  });

  it('returns upcoming rules and prior generated transactions for the authenticated user', async () => {
    const rule = makeRule();
    const generated = [{
      _id: 'expense-id',
      title: 'Monthly Salary',
      date: '2026-11-01',
      recurringOccurrenceId: `${rule._id}:2026-11-01`,
    }];
    mockRecurringTransaction.find.mockResolvedValue([rule]);
    mockExpense.find.mockResolvedValue(generated);
    const res = response();

    await getRecurringTransactions(request(), res);

    expect(mockService.processDueRecurringTransactions).toHaveBeenCalledWith('user-id');
    expect(mockRecurringTransaction.find).toHaveBeenCalledWith({
      userId: 'user-id',
      status: { $in: ['active', 'paused', 'completed'] },
    });
    expect(mockExpense.find).toHaveBeenCalledWith({
      userId: 'user-id',
      recurringOccurrenceId: { $exists: true },
    });
    expect(res.json).toHaveBeenCalledWith({
      recurringTransactions: [rule],
      generatedTransactions: generated,
    });
  });
});
