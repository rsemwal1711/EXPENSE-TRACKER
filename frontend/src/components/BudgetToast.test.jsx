import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import BudgetToast from './BudgetToast';

describe('BudgetToast', () => {
  it('shows a budget warning and can be dismissed', () => {
    const onDismiss = vi.fn();
    const onOpenBudgets = vi.fn();
    render(
      <BudgetToast
        notice={{
          id: 1,
          severity: 'warning',
          title: 'Budget warning',
          messages: ['Monthly budget is 81% used — ₹7,600 remaining.'],
        }}
        onDismiss={onDismiss}
        onOpenBudgets={onOpenBudgets}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Monthly budget is 81% used');
    fireEvent.click(screen.getByRole('button', { name: 'View budget page' }));
    expect(onOpenBudgets).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss budget alert' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
