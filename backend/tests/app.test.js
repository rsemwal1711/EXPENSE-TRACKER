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
  countDocuments: vi.fn(),
}))

const mockUser = vi.hoisted(() => ({
  findByIdAndUpdate: vi.fn(),
}))

vi.mock('../models/Expense.js', () => ({
  default: mockExpense,
}))

vi.mock('../models/User.js', () => ({
  default: mockUser,
}))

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
  const makeUserResult = (xp) => ({ _id: 'user123', xp })

  test('creates expense and awards base XP (15)', async () => {
    mockExpense.create.mockResolvedValue({ _id: 'newExp' })
    mockExpense.countDocuments.mockResolvedValue(3)
    mockUser.findByIdAndUpdate.mockResolvedValue(makeUserResult(15))

    const req = mockReq({ body: { amount: 200, type: 'expense' } })
    const res = mockRes()

    await addExpense(req, res)

    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalled()
  })

  test('milestone 10 gives 100 XP bonus', async () => {
    mockExpense.create.mockResolvedValue({ _id: 'exp10' })
    mockExpense.countDocuments.mockResolvedValue(10)
    mockUser.findByIdAndUpdate.mockResolvedValue(makeUserResult(115))

    const res = mockRes()
    await addExpense(mockReq({ body: { amount: 50 } }), res)

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        milestoneBonus: 100,
      })
    )
  })

  test('milestone 25 gives 150 XP bonus', async () => {
    mockExpense.create.mockResolvedValue({ _id: 'exp25' })
    mockExpense.countDocuments.mockResolvedValue(25)
    mockUser.findByIdAndUpdate.mockResolvedValue(makeUserResult(165))

    const res = mockRes()
    await addExpense(mockReq({ body: {} }), res)

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        milestoneBonus: 150,
      })
    )
  })

  test('milestone 50 gives 250 XP bonus', async () => {
    mockExpense.create.mockResolvedValue({ _id: 'exp50' })
    mockExpense.countDocuments.mockResolvedValue(50)
    mockUser.findByIdAndUpdate.mockResolvedValue(makeUserResult(265))

    const res = mockRes()
    await addExpense(mockReq({ body: {} }), res)

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        milestoneBonus: 250,
      })
    )
  })
})


// ─────────────────────────────────────────────────────────────
// updateExpense
// ─────────────────────────────────────────────────────────────

describe('updateExpense', () => {
  test('updates expense and awards 5 XP', async () => {
    const updatedExpense = { _id: 'exp1' }

    mockExpense.findOneAndUpdate.mockResolvedValue(updatedExpense)
    mockUser.findByIdAndUpdate.mockResolvedValue({ xp: 20 })

    const req = mockReq({ params: { id: 'exp1' }, body: { amount: 300 } })
    const res = mockRes()

    await updateExpense(req, res)

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        xpEarned: 5,
      })
    )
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
})


// ─────────────────────────────────────────────────────────────
// Milestone logic
// ─────────────────────────────────────────────────────────────

describe('milestone logic', () => {
  const runAdd = async (count) => {
    mockExpense.create.mockResolvedValue({ _id: 'e' })
    mockExpense.countDocuments.mockResolvedValue(count)
    mockUser.findByIdAndUpdate.mockResolvedValue({ xp: 999 })

    const res = mockRes()
    await addExpense(mockReq({ body: {} }), res)

    return res.json.mock.calls[0][0]
  }

  test.each([
    [10, 100],
    [25, 150],
    [50, 250],
  ])('count=%i bonus=%i', async (count, bonus) => {
    const result = await runAdd(count)
    expect(result.milestoneBonus).toBe(bonus)
  })
})