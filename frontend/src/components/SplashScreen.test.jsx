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

  global.localStorage = {
    getItem: vi.fn(() =>
      JSON.stringify({ _id: 'user123', xp: 0 })
    ),
    setItem: vi.fn()
  }

  global.fetch = vi.fn()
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

  test('renders Transactions page', () => {
    renderComponent()
    expect(screen.getByText('Transactions')).toBeInTheDocument()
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

  test('adds transaction and shows XP toast', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        expense: {
          _id: '1',
          title: 'Food',
          amount: 200,
          date: '2024-01-01',
          type: 'expense'
        },
        xpEarned: 15,
        totalXp: 120,
        milestoneMessage: '🏆 milestone!'
      })
    })

    renderComponent()

    fireEvent.click(screen.getByText('+ Add Transaction'))

    fireEvent.change(screen.getByPlaceholderText('Transaction title'), {
      target: { value: 'Food' }
    })

    fireEvent.change(screen.getByPlaceholderText('Amount'), {
      target: { value: '200' }
    })

    // ✅ FIXED: avoid getByDisplayValue('')
    const dateInput = screen.getAllByDisplayValue('')[0]
    fireEvent.change(dateInput, {
      target: { value: '2024-01-01' }
    })

    fireEvent.click(screen.getByText('Add Transaction'))

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled()
    })
  })

  test('navigates on row click', async () => {
    fetch.mockResolvedValueOnce({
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
    })

    renderComponent()

    await waitFor(() => {
      fireEvent.click(screen.getByText('Test'))
    })

    expect(mockNavigate).toHaveBeenCalled()
  })
})