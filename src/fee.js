//  3% of the amount, minimum USD 2.00. Amounts must be USD 10 - 1,000.
// calculated in whole CENTS (integers) to avoid floating-point errors.

const MIN_AMOUNT = 10;
const MAX_AMOUNT = 1000;
const FEE_PERCENT = 3;
const MIN_FEE_CENTS = 200;

function calculateFee(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
    throw new Error('amount must be a positive number');
  }
  const amountCents = Math.round(amount * 100);
  const percentFeeCents = Math.round((amountCents * FEE_PERCENT) / 100);
  const feeCents = Math.max(percentFeeCents, MIN_FEE_CENTS);
  return feeCents / 100;
}

// Returns an error message, or null if the amount is fine.
function validateAmount(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'amount must be a number';
  }
  if (Math.round(amount * 100) / 100 !== amount) {
    return 'amount can have at most 2 decimal places';
  }
  if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    return `amount must be between ${MIN_AMOUNT} and ${MAX_AMOUNT}`;
  }
  return null;
}

module.exports = { calculateFee, validateAmount };
