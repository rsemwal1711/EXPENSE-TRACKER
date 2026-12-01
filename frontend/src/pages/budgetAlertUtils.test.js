import { describe, expect, it } from 'vitest';
import { getBudgetThresholdNotice } from './budgetAlertUtils';

const summary = (status, percentage, remaining) => ({
  overall: { limit: 40000, status, percentage, remaining },
  categories: [{
    category: 'food',
    limit: 8000,
    status,
    percentage,
    remaining,
  }],
});

describe('budget threshold notices', () => {
  it('creates a warning whenever spending is at or above the configured threshold', () => {
    const notice = getBudgetThresholdNotice(summary('near-limit', 63, 3700));

    expect(notice).toMatchObject({
      severity: 'warning',
      title: 'Budget warning',
      messages: expect.arrayContaining([
        expect.stringContaining('Monthly budget is 63% used'),
        expect.stringContaining('Food budget is 63% used'),
      ]),
    });
    expect(getBudgetThresholdNotice(summary('near-limit', 65, 3500))).not.toBeNull();
  });

  it('continues notifying for every expense while a limit remains exceeded', () => {
    const exceeded = summary('over-budget', 101, -400);

    expect(getBudgetThresholdNotice(exceeded)).toMatchObject({
      severity: 'danger',
      title: 'Budget limit exceeded',
      messages: expect.arrayContaining([
        expect.stringContaining('Monthly budget exceeded by ₹400'),
      ]),
    });
    expect(getBudgetThresholdNotice(summary('over-budget', 103, -1200))).not.toBeNull();
  });
});
