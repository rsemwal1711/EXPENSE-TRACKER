import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecurringTransactions from './RecurringTransactions';

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('RecurringTransactions', () => {
  let rules;

  beforeEach(() => {
    rules = [];
    globalThis.localStorage = {
      getItem: vi.fn((key) => (key === 'user' ? JSON.stringify({ _id: 'user-id' }) : 'token')),
    };
    globalThis.fetch = vi.fn(async (_url, options = {}) => {
      const method = options.method || 'GET';
      if (method === 'GET') return response({ recurringTransactions: rules, generatedTransactions: [] });
      if (method === 'POST') {
        const payload = JSON.parse(options.body);
        const rule = { ...payload, _id: 'rule-id', nextRunDate: payload.startDate };
        rules = [rule];
        return response({ recurringTransaction: rule }, 201);
      }
      return response({ message: 'Unexpected request' }, 400);
    });
  });

  it('keeps schedule details collapsed until the user expands them', () => {
    render(<RecurringTransactions />);

    expect(screen.queryByText('Your schedules')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /View schedules/ }));
    expect(screen.getByText('Your schedules')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide schedules' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('creates a monthly salary schedule with its day and local time zone', async () => {
    render(<RecurringTransactions />);

    fireEvent.click(screen.getByRole('button', { name: 'Add Recurring Transaction' }));
    fireEvent.change(screen.getByLabelText('Transaction title'), {
      target: { value: 'Monthly Salary' },
    });
    fireEvent.change(screen.getByLabelText('Amount (₹)'), {
      target: { value: '40000' },
    });
    fireEvent.change(screen.getByLabelText('Transaction type'), {
      target: { value: 'income' },
    });
    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: 'salary' },
    });
    fireEvent.change(screen.getByLabelText('Repeat on day'), {
      target: { value: '1' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add schedule' }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/recurring-transactions'),
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"title":"Monthly Salary"'),
        }),
      );
    });

    const requestBody = JSON.parse(globalThis.fetch.mock.calls.find(([, options]) => options?.method === 'POST')[1].body);
    expect(requestBody).toEqual(expect.objectContaining({
      amount: 40000,
      type: 'income',
      expenseType: 'salary',
      frequency: 'monthly',
      dayOfMonth: 1,
    }));
    expect(requestBody.timeZone).toBeTruthy();
    expect(await screen.findByText('Recurring transaction added.')).toBeInTheDocument();
  });
});
