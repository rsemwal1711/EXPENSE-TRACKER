import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Budgets from './Budgets';
import { requestBudget } from './budgetUtils';

vi.mock('./budgetUtils', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, requestBudget: vi.fn() };
});

const budgetSummary = {
  month: '2026-11',
  budget: {
    overallLimit: 40000,
    alertThreshold: 80,
    categoryLimits: [{ category: 'food', limit: 8000 }],
  },
  overall: {
    limit: 40000,
    spent: 1200,
    remaining: 38800,
    percentage: 3,
    threshold: 80,
    status: 'on-track',
  },
  categories: [{
    category: 'food',
    limit: 8000,
    spent: 1200,
    remaining: 6800,
    percentage: 15,
    status: 'on-track',
  }],
};

describe('Budgets page', () => {
  beforeEach(() => {
    localStorage.setItem('token', 'token');
    requestBudget.mockResolvedValue(budgetSummary);
  });

  it('shows actual spending and saves overall and category limits', async () => {
    render(<Budgets />);

    expect(await screen.findByRole('heading', {
      name: /₹1,200\s+of\s+₹40,000/,
    })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Overall monthly limit (₹)'), {
      target: { value: '45000' },
    });
    fireEvent.change(screen.getByLabelText('Food & dining monthly limit in rupees'), {
      target: { value: '9000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update budget' }));

    await waitFor(() => {
      expect(requestBudget).toHaveBeenLastCalledWith(expect.any(String), {
        method: 'PUT',
        body: expect.objectContaining({
          overallLimit: 45000,
          alertThreshold: 80,
          categoryLimits: [{ category: 'food', limit: 9000 }],
        }),
      });
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/Budget saved/);
  });

  it('asks for confirmation before deleting the selected month budget', async () => {
    requestBudget.mockResolvedValueOnce(budgetSummary).mockResolvedValueOnce({
      ...budgetSummary,
      budget: null,
      overall: {
        ...budgetSummary.overall,
        limit: null,
        remaining: null,
        percentage: 0,
        status: 'not-set',
      },
    });
    render(<Budgets />);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete budget' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('Your transactions will not be deleted.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete budget' }));

    await waitFor(() => {
      expect(requestBudget).toHaveBeenLastCalledWith(expect.any(String), { method: 'DELETE' });
    });
    expect(await screen.findByText(/Budget deleted for/)).toBeInTheDocument();
    expect(screen.queryByText(/Spent so far|Spent ₹1,200/)).not.toBeInTheDocument();
  });
});
