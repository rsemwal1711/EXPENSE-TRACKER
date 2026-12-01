import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BudgetOverview from './BudgetOverview';
import { requestBudget } from '../pages/budgetUtils';

vi.mock('../pages/budgetUtils', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, requestBudget: vi.fn() };
});

describe('BudgetOverview', () => {
  beforeEach(() => {
    requestBudget.mockResolvedValue({
      budget: { overallLimit: 40000, alertThreshold: 80 },
      overall: {
        limit: 40000,
        spent: 34000,
        remaining: 6000,
        percentage: 85,
        threshold: 80,
        status: 'near-limit',
      },
      categories: [],
    });
  });

  it('shows monthly budget progress and opens the budget page', async () => {
    const onManage = vi.fn();
    render(<BudgetOverview onManage={onManage} />);

    expect(await screen.findByText('₹34,000')).toBeInTheDocument();
    expect(screen.getByText('₹6,000')).toBeInTheDocument();
    expect(screen.getByText('Near your limit')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Manage budgets/ }));
    expect(onManage).toHaveBeenCalledOnce();
  });
});
