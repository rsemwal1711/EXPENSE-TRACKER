import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, test, expect, vi, beforeEach } from 'vitest'
import Transactions from '../pages/Transactions'
import { MemoryRouter } from 'react-router-dom'

// ─────────────────────────────
// MOCK NAVIGATION
// ─────────────────────────────

const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate
  }
})

// ─────────────────────────────
// GLOBAL MOCKS
// ─────────────────────────────

beforeEach(() => {
  vi.clearAllMocks()

  globalThis.localStorage = {
    getItem: vi.fn(() => JSON.stringify({ _id: 'user123' })),
    setItem: vi.fn()
  }

  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => []
  })
})

// ─────────────────────────────
// RENDER HELPER
// ─────────────────────────────

const renderComponent = () =>
  render(
    <MemoryRouter>
      <Transactions />
    </MemoryRouter>
  )

// ─────────────────────────────
// TESTS
// ─────────────────────────────

describe('Transactions Component', () => {

  test('renders transaction controls', () => {
    renderComponent()
    expect(screen.getByText('+ Add Transaction')).toBeInTheDocument()
  })

  test('opens add transaction form', () => {
    renderComponent()

    fireEvent.click(screen.getByText('+ Add Transaction'))

    expect(screen.getByText('Add Transaction')).toBeInTheDocument()
  })

  test('updates title input', () => {
    renderComponent()

    fireEvent.click(screen.getByText('+ Add Transaction'))

    const input = screen.getByPlaceholderText('Transaction title')
    fireEvent.change(input, { target: { value: 'Food' } })

    expect(input.value).toBe('Food')
  })

  test('fetches expenses on mount', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => []
    })

    renderComponent()

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled()
    })
  })

  test('adds transaction without showing XP rewards', async () => {
    fetch.mockImplementation((url, options = {}) => {
      if (url.includes('/recurring-transactions')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ recurringTransactions: [], generatedTransactions: [] })
        })
      }
      if (options.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            expense: {
              _id: '1',
              title: 'Food',
              amount: 200,
              date: '2024-01-01',
              type: 'expense'
            },
          })
        })
      }
      return Promise.resolve({ ok: true, json: async () => [] })
    })

    renderComponent()
    await waitFor(() => {
      expect(fetch.mock.calls.some(([url]) => url.includes('/expenses/'))).toBe(true)
    })

    fireEvent.click(screen.getByText('+ Add Transaction'))

    fireEvent.change(screen.getByPlaceholderText('Transaction title'), {
      target: { value: 'Food' }
    })

    fireEvent.change(screen.getByPlaceholderText('Amount'), {
      target: { value: '200' }
    })

    const dateInput = document.querySelector('input[type="date"]')
    fireEvent.change(dateInput, {
      target: { value: '2024-01-01' }
    })

    fireEvent.click(screen.getByText('Add Transaction'))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/expenses/'),
        expect.objectContaining({ method: 'POST' })
      )
    })
    expect(screen.queryByText(/XP earned/)).not.toBeInTheDocument()
  })

  test('navigates on row click', async () => {
    fetch.mockImplementation((url) => Promise.resolve(url.includes('/recurring-transactions')
      ? {
          ok: true,
          json: async () => ({ recurringTransactions: [], generatedTransactions: [] })
        }
      : {
          ok: true,
          json: async () => [
            {
              _id: '123',
              title: 'Test',
              amount: 100,
              date: '2024-01-01',
              type: 'expense'
            }
          ]
        }))

    renderComponent()

    await waitFor(() => {
      fireEvent.click(screen.getByText('Test'))
    })

    expect(mockNavigate).toHaveBeenCalled()
  })

  test('includes generated recurring income and expenses in totals', async () => {
    fetch.mockImplementation(url => Promise.resolve(url.includes('/recurring-transactions')
      ? {
          ok: true,
          json: async () => ({ recurringTransactions: [], generatedTransactions: [] })
        }
      : {
          ok: true,
          json: async () => [
            {
              _id: 'salary-id',
              title: 'Monthly Salary',
              amount: 40000,
              date: '2026-11-01',
              type: 'income',
              expenseType: 'salary',
              recurringOccurrenceId: 'salary-rule:2026-11-01'
            },
            {
              _id: 'rent-id',
              title: 'Monthly Rent',
              amount: 5000,
              date: '2026-11-01',
              type: 'expense',
              expenseType: 'rent',
              recurringOccurrenceId: 'rent-rule:2026-11-01'
            }
          ]
        }))

    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Total Income').parentElement.querySelector('strong')).toHaveTextContent('₹40,000')
    })
    expect(screen.getByText('Total Expenses').parentElement.querySelector('strong')).toHaveTextContent('₹5,000')
    expect(screen.getByText('Balance').parentElement.querySelector('strong')).toHaveTextContent('₹35,000')
    expect(screen.getAllByText('Recurring')).toHaveLength(2)
  })

  test('shows five transactions initially and reveals more on request', async () => {
    const transactions = Array.from({ length: 7 }, (_, index) => ({
      _id: `transaction-${index + 1}`,
      title: `Transaction ${index + 1}`,
      amount: 100 + index,
      date: `2024-01-${String(index + 1).padStart(2, '0')}`,
      type: 'expense'
    }))
    fetch.mockImplementation(url => Promise.resolve(url.includes('/recurring-transactions')
      ? {
          ok: true,
          json: async () => ({ recurringTransactions: [], generatedTransactions: [] })
        }
      : { ok: true, json: async () => transactions }))

    renderComponent()

    await waitFor(() => {
      expect(screen.getByText('Transaction 7')).toBeInTheDocument()
      expect(screen.getByText('Transaction 3')).toBeInTheDocument()
    })
    expect(screen.queryByText('Transaction 2')).not.toBeInTheDocument()
    expect(screen.getByText('Showing 5 of 7 transactions')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show more transactions' }))
    expect(screen.getByText('Transaction 2')).toBeInTheDocument()
    expect(screen.getByText('Transaction 1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show fewer transactions' }))
    expect(screen.queryByText('Transaction 2')).not.toBeInTheDocument()
  })
})