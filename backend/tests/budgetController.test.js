import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockBudget = vi.hoisted(() => ({
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
}));
const mockExpense = vi.hoisted(() => ({
  find: vi.fn(),
}));

vi.mock('../models/Budget.js', () => ({ default: mockBudget }));
vi.mock('../models/Expense.js', () => ({ default: mockExpense }));

const {
  deleteMonthlyBudget,
  getMonthlyBudget,
  saveMonthlyBudget,
} = await import('../controllers/budgetController.js');

const makeResponse = () => {
  const response = {};
  response.status = vi.fn().mockReturnValue(response);
  response.json = vi.fn().mockReturnValue(response);
  return response;
};

const makeRequest = ({ month = '2026-11', body = {} } = {}) => ({
  params: { month },
  body,
  user: { id: 'user-id' },
});

beforeEach(() => vi.clearAllMocks());

describe('monthly budgets', () => {
  it('calculates spending from expenses only and returns budget status', async () => {
    const budget = {
      overallLimit: 40000,
      alertThreshold: 80,
      categoryLimits: [{ category: 'food', limit: 8000 }],
    };
    mockBudget.findOne.mockResolvedValue(budget);
    mockExpense.find.mockResolvedValue([
      { amount: 34000, expenseType: 'rent' },
      { amount: 7300, expenseType: 'food' },
    ]);
    const response = makeResponse();

    await getMonthlyBudget(makeRequest(), response);

    expect(mockBudget.findOne).toHaveBeenCalledWith({ userId: 'user-id', month: '2026-11' });
    expect(mockExpense.find).toHaveBeenCalledWith({
      userId: 'user-id',
      type: 'expense',
      date: { $regex: '^2026-11-' },
    });
    const result = response.json.mock.calls[0][0];
    expect(result.overall).toMatchObject({
      limit: 40000,
      spent: 41300,
      remaining: -1300,
      percentage: 103,
      status: 'over-budget',
    });
    expect(result.categories.find(item => item.category === 'food')).toMatchObject({
      limit: 8000,
      spent: 7300,
      remaining: 700,
      status: 'near-limit',
    });
  });

  it('rejects invalid month values without querying storage', async () => {
    const response = makeResponse();

    await getMonthlyBudget(makeRequest({ month: '2026-13' }), response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(mockBudget.findOne).not.toHaveBeenCalled();
    expect(mockExpense.find).not.toHaveBeenCalled();
  });

  it('rejects category limits whose total exceeds the overall limit', async () => {
    const response = makeResponse();

    await saveMonthlyBudget(makeRequest({
      body: {
        overallLimit: 10000,
        alertThreshold: 80,
        categoryLimits: [
          { category: 'food', limit: 6000 },
          { category: 'rent', limit: 5000 },
        ],
      },
    }), response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(mockBudget.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('saves budget settings for the authenticated user and returns current spending', async () => {
    const budget = {
      overallLimit: 35000,
      alertThreshold: 70,
      categoryLimits: [{ category: 'food', limit: 8000 }],
    };
    mockBudget.findOneAndUpdate.mockResolvedValue(budget);
    mockExpense.find.mockResolvedValue([{ amount: 1200, expenseType: 'food' }]);
    const response = makeResponse();

    await saveMonthlyBudget(makeRequest({
      body: {
        overallLimit: 35000,
        alertThreshold: 70,
        categoryLimits: [{ category: 'food', limit: 8000 }],
      },
    }), response);

    expect(mockBudget.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'user-id', month: '2026-11' },
      { $set: { overallLimit: 35000, alertThreshold: 70, categoryLimits: [{ category: 'food', limit: 8000 }] } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    expect(response.json.mock.calls[0][0].overall).toMatchObject({
      limit: 35000,
      spent: 1200,
      remaining: 33800,
      status: 'on-track',
    });
  });

  it('deletes only the authenticated user’s budget for the selected month', async () => {
    mockBudget.findOneAndDelete.mockResolvedValue({ overallLimit: 35000 });
    mockExpense.find.mockResolvedValue([{ amount: 1200, expenseType: 'food' }]);
    const response = makeResponse();

    await deleteMonthlyBudget(makeRequest(), response);

    expect(mockBudget.findOneAndDelete).toHaveBeenCalledWith({
      userId: 'user-id',
      month: '2026-11',
    });
    expect(response.json.mock.calls[0][0]).toMatchObject({
      budget: null,
      overall: { limit: null, spent: 1200, status: 'not-set' },
    });
  });

  it('returns not found when the selected month has no saved budget', async () => {
    mockBudget.findOneAndDelete.mockResolvedValue(null);
    const response = makeResponse();

    await deleteMonthlyBudget(makeRequest(), response);

    expect(response.status).toHaveBeenCalledWith(404);
  });
});
