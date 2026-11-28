import { describe, expect, it } from 'vitest';
import { resolveTransactionIcon } from './transactionIconUtils';

describe('resolveTransactionIcon', () => {
  it('uses item-specific icons when a transaction title identifies an item', () => {
    expect(resolveTransactionIcon('Bolt Smart Watch', 'electronics')).toBe('watch');
    expect(resolveTransactionIcon('Fridge', 'electronics')).toBe('fridge');
    expect(resolveTransactionIcon('Havells Lloyd TV', 'electronics')).toBe('television');
    expect(resolveTransactionIcon('Water Bill', 'utilities')).toBe('water');
    expect(resolveTransactionIcon('Dry Fruits', 'grocery')).toBe('groceries');
    expect(resolveTransactionIcon('Stock Market', 'other')).toBe('chart');
  });

  it('uses category icons as a fallback and a distinct icon for income', () => {
    expect(resolveTransactionIcon('Miscellaneous', 'transport')).toBe('car');
    expect(resolveTransactionIcon('Salary', 'other', 'income')).toBe('income');
  });
});
