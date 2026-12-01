/**
 * Rounds a monetary amount to 2 decimal places safely to avoid IEEE 754 drift.
 */
const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Formats a number in Indian Rupees (e.g. ₹1,00,000) for notification messages.
 */
const formatINR = (amount) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(roundMoney(amount));
};

module.exports = { roundMoney, formatINR };
