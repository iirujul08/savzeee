export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  return new Date(dateInput).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const GOAL_CATEGORIES = [
  'Trips',
  'Bikes',
  'Cars',
  'Gadgets',
  'Education',
  'Emergency',
  'Custom',
];

export const PERMISSION_MODE_LABELS = {
  ASK_EVERY_TIME: 'Ask Every Time',
  LIMITED_TRANSACTIONS: 'Limited Transactions',
  AMOUNT_LIMITED: 'Amount-Limited',
  NO_AUTHORIZATION: 'No Authorization (Revoked)',
  OWN_FUNDS: 'Own Funds',
};

export const TRANSACTION_TYPE_LABELS = {
  personal_contribution: 'Personal Contribution',
  group_contribution: 'Group Contribution',
  group_spending: 'Group Spending',
  refund: 'Trip Refund',
  charity_allocation: 'Charity Allocation',
};
