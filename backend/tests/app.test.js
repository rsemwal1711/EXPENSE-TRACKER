import request from 'supertest'
import { app } from '../server.js'
import { describe, it, test, expect, beforeEach, vi } from 'vitest'

// ─────────────────────────────────────────────────────────────
// API TESTS (supertest)
// ─────────────────────────────────────────────────────────────

describe('Backend app', () => {
  it('returns health status', async () => {
    const response = await request(app).get('/health')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })
  it('returns 404 for unknown routes', async () => {
    const response = await request(app).get('/unknown-route')
    expect(response.status).toBe(404)
  })

  it('requires authentication for goal routes', async () => {
    const response = await request(app).get('/goals')
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ message: 'Access token required' })
  })

  it('requires authentication for recurring transaction routes', async () => {
    const response = await request(app).get('/recurring-transactions')
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ message: 'Access token required' })
  })

  it('requires authentication for budget routes', async () => {
    const response = await request(app).get('/budgets/2026-11')
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ message: 'Access token required' })
  })

  it('requires authentication for profile picture routes', async () => {
    const response = await request(app).get('/users/profile-picture')
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ message: 'Access token required' })
  })
})


// ─────────────────────────────────────────────────────────────
// MOCKS (Vitest)
// ─────────────────────────────────────────────────────────────

const mockExpense = vi.hoisted(() => ({
  find: vi.fn(),
  findById: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
  create: vi.fn(),
}))

const mockGoal = vi.hoisted(() => ({
  find: vi.fn(),
  create: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
}))

const mockBudget = vi.hoisted(() => ({
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
}))

const mockRecurringTransaction = vi.hoisted(() => ({
  find: vi.fn(),
  create: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  findOneAndDelete: vi.fn(),
  updateOne: vi.fn(),
}))

const mockRecurringService = vi.hoisted(() => ({
  getFirstScheduledDateOnOrAfter: vi.fn(),
  getLocalDate: vi.fn(),
  isValidDateOnly: vi.fn(),
  processDueRecurringTransactions: vi.fn().mockResolvedValue(undefined),
  processAllDueRecurringTransactions: vi.fn().mockResolvedValue(undefined),
  startRecurringTransactionScheduler: vi.fn(),
}))

vi.mock('../models/Expense.js', () => ({
  default: mockExpense,
}))

vi.mock('../models/User.js', () => ({
  default: {},
}))

vi.mock('../models/Goal.js', () => ({
  default: mockGoal,
}))

vi.mock('../models/Budget.js', () => ({
  default: mockBudget,
}))

vi.mock('../models/RecurringTransaction.js', () => ({
  default: mockRecurringTransaction,
}))

vi.mock('../services/recurringTransactionService.js', () => mockRecurringService)

vi.mock('mongoose', () => ({
  default: { models: {}, model: vi.fn() },
}))


// ─────────────────────────────────────────────────────────────
// IMPORT CONTROLLER (after mocks)
// ─────────────────────────────────────────────────────────────

const {
  getExpenses,
  getExpenseById,
  addExpense,
  updateExpense,
  deleteExpense,
  getExpenseSummary,
} = await import('../controllers/expenseController.js')


// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

const mockReq = (overrides = {}) => ({
  user: { id: 'user123' },
  params: {},
  body: {},
  ...overrides,
})

const mockRes = () => {
  const res = {}
  res.status = vi.fn().mockReturnValue(res)
  res.json = vi.fn().mockReturnValue(res)
  return res
}

beforeEach(() => vi.clearAllMocks())


// ─────────────────────────────────────────────────────────────
// getExpenses
// ─────────────────────────────────────────────────────────────

describe('getExpenses', () => {
  test('returns expenses sorted by createdAt desc', async () => {
    const fakeExpenses = [{ _id: '1' }, { _id: '2' }]

    mockExpense.find.mockReturnValue({
      sort: vi.fn().mockResolvedValue(fakeExpenses),
    })

    const req = mockReq()
    const res = mockRes()

    await getExpenses(req, res)

    expect(mockExpense.find).toHaveBeenCalledWith({ userId: 'user123' })
    expect(mockRecurringService.processDueRecurringTransactions).toHaveBeenCalledWith('user123')
    expect(res.json).toHaveBeenCalledWith(fakeExpenses)
  })

  test('returns 500 on DB error', async () => {
    mockExpense.find.mockReturnValue({
      sort: vi.fn().mockRejectedValue(new Error('DB down')),
    })

    const res = mockRes()
    await getExpenses(mockReq(), res)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ message: 'DB down' })
  })
})


// ─────────────────────────────────────────────────────────────
// getExpenseById
// ─────────────────────────────────────────────────────────────

describe('getExpenseById', () => {
  test('returns the expense when found', async () => {
    const fakeExpense = { _id: 'exp1' }
    mockExpense.findById.mockResolvedValue(fakeExpense)

    const req = mockReq({ params: { id: 'exp1' } })
    const res = mockRes()

    await getExpenseById(req, res)

    expect(mockExpense.findById).toHaveBeenCalledWith('exp1')
    expect(res.json).toHaveBeenCalledWith(fakeExpense)
  })

  test('returns 404 when expense not found', async () => {
    mockExpense.findById.mockResolvedValue(null)

    const res = mockRes()
    await getExpenseById(mockReq({ params: { id: 'missing' } }), res)

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ message: 'Not found' })
  })

  test('returns 500 on DB error', async () => {
    mockExpense.findById.mockRejectedValue(new Error('Timeout'))

    const res = mockRes()
    await getExpenseById(mockReq({ params: { id: 'x' } }), res)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ message: 'Timeout' })
  })
})


// ─────────────────────────────────────────────────────────────
// addExpense
// ─────────────────────────────────────────────────────────────

describe('addExpense', () => {
  test('creates an expense without awarding XP', async () => {
    const expense = { _id: 'newExp' }
    mockExpense.create.mockResolvedValue(expense)

    const req = mockReq({ body: { amount: 200, type: 'expense' } })
    const res = mockRes()

    await addExpense(req, res)

    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalledWith({ expense })
  })
})


// ─────────────────────────────────────────────────────────────
// updateExpense
// ─────────────────────────────────────────────────────────────

describe('updateExpense', () => {
  test('updates an expense without awarding XP', async () => {
    const updatedExpense = { _id: 'exp1' }

    mockExpense.findOneAndUpdate.mockResolvedValue(updatedExpense)

    const req = mockReq({ params: { id: 'exp1' }, body: { amount: 300 } })
    const res = mockRes()

    await updateExpense(req, res)

    expect(res.json).toHaveBeenCalledWith({ expense: updatedExpense })
  })

  test('returns 404 if not found', async () => {
    mockExpense.findOneAndUpdate.mockResolvedValue(null)

    const res = mockRes()
    await updateExpense(mockReq({ params: { id: 'ghost' } }), res)

    expect(res.status).toHaveBeenCalledWith(404)
  })
})


// ─────────────────────────────────────────────────────────────
// deleteExpense
// ─────────────────────────────────────────────────────────────

describe('deleteExpense', () => {
  test('deletes expense', async () => {
    mockExpense.findOneAndDelete.mockResolvedValue({ _id: 'exp1' })

    const res = mockRes()
    await deleteExpense(mockReq({ params: { id: 'exp1' } }), res)

    expect(res.json).toHaveBeenCalledWith({
      message: 'Deleted successfully',
    })
  })
})


// ─────────────────────────────────────────────────────────────
// getExpenseSummary
// ─────────────────────────────────────────────────────────────

describe('getExpenseSummary', () => {
  test('returns summary structure', async () => {
    mockExpense.find.mockResolvedValue([])

    const res = mockRes()
    await getExpenseSummary(mockReq(), res)

    expect(res.json).toHaveBeenCalledWith({
      monthly: [],
      byCategory: [],
    })
  })

  test('includes generated recurring entries in monthly and category reports', async () => {
    mockExpense.find.mockResolvedValue([
      {
        date: '2026-11-01',
        amount: 40000,
        type: 'income',
        expenseType: 'salary',
        recurringOccurrenceId: 'rule-id:2026-11-01',
      },
      {
        date: '2026-11-01',
        amount: 5000,
        type: 'expense',
        expenseType: 'rent',
        recurringOccurrenceId: 'rent-rule:2026-11-01',
      },
    ])
    const res = mockRes()

    await getExpenseSummary(mockReq(), res)

    expect(res.json).toHaveBeenCalledWith({
      monthly: [{ month: '2026-11', income: 40000, expense: 5000 }],
      byCategory: [{ name: 'rent', value: 5000 }],
    })
  })
})

