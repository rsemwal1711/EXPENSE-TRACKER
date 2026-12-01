import { formatCurrency } from './budgetUtils';

const makeBudgetMessage = (current, label) => {
  if (!current || current.limit === null) return null;

  if (current.status === 'over-budget') {
    return {
      severity: 'danger',
      message: `${label} budget exceeded by ${formatCurrency(Math.abs(current.remaining))}.`,
    };
  }

  if (current.status === 'near-limit') {
    return {
      severity: 'warning',
      message: `${label} budget is ${current.percentage}% used — ${formatCurrency(current.remaining)} remaining.`,
    };
  }

  return null;
};

export const getBudgetThresholdNotice = current => {
  if (!current) return null;

  const crossings = [
    makeBudgetMessage(current.overall, 'Monthly'),
  ];

  for (const category of current.categories || []) {
    const label = category.category.charAt(0).toUpperCase() + category.category.slice(1);
    crossings.push(makeBudgetMessage(category, label));
  }

  const alerts = crossings.filter(Boolean);
  if (!alerts.length) return null;

  const severity = alerts.some(alert => alert.severity === 'danger') ? 'danger' : 'warning';
  return {
    severity,
    title: severity === 'danger' ? 'Budget limit exceeded' : 'Budget warning',
    messages: alerts.map(alert => alert.message),
  };
};
