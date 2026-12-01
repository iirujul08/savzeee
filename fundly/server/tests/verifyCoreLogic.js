const assert = require('assert');
const { evaluatePermissionForSlice } = require('../services/spendingService');
const { calculateSettlementPreview } = require('../services/settlementService');

console.log('Running Fundly core financial & authorization logic tests...');

// 1. Permission Mode 1: ASK_EVERY_TIME
const askEvery = evaluatePermissionForSlice(
  { isActive: true, mode: 'ASK_EVERY_TIME' },
  500
);
assert.strictEqual(askEvery.status, 'pending');

// 2. Permission Mode 2: LIMITED_TRANSACTIONS (within limit & expired)
const limitedValid = evaluatePermissionForSlice(
  {
    _id: 'perm1',
    isActive: true,
    mode: 'LIMITED_TRANSACTIONS',
    maxTransactions: 5,
    usedTransactions: 4,
  },
  500
);
assert.strictEqual(limitedValid.status, 'auto_approved');

const limitedExpired = evaluatePermissionForSlice(
  {
    _id: 'perm1',
    isActive: true,
    mode: 'LIMITED_TRANSACTIONS',
    maxTransactions: 5,
    usedTransactions: 5,
  },
  500
);
assert.strictEqual(limitedExpired.status, 'pending');

// 3. Permission Mode 3: AMOUNT_LIMITED (within & over cap)
const amountValid = evaluatePermissionForSlice(
  {
    _id: 'perm2',
    isActive: true,
    mode: 'AMOUNT_LIMITED',
    maxAmountPerTx: 1000,
  },
  1000
);
assert.strictEqual(amountValid.status, 'auto_approved');

const amountOver = evaluatePermissionForSlice(
  {
    _id: 'perm2',
    isActive: true,
    mode: 'AMOUNT_LIMITED',
    maxAmountPerTx: 1000,
  },
  1001
);
assert.strictEqual(amountOver.status, 'pending');

// 4. Permission Mode 4: NO_AUTHORIZATION / revoked
const revoked = evaluatePermissionForSlice(
  {
    _id: 'perm3',
    isActive: false,
    mode: 'NO_AUTHORIZATION',
  },
  100
);
assert.strictEqual(revoked.status, 'pending');

// 5. Settlement: Proportional >= ₹50
const sampleGroup = {
  totalContributed: 12000,
  totalSpent: 2000,
  currentBalance: 10000,
  members: [
    { user: 'u1', totalContributed: 5000, totalSpent: 1000, remainingBalance: 4000 },
    { user: 'u2', totalContributed: 3000, totalSpent: 500, remainingBalance: 2500 },
    { user: 'u3', totalContributed: 4000, totalSpent: 500, remainingBalance: 3500 },
  ],
};
const propSettlement = calculateSettlementPreview(sampleGroup, 'proportional');
assert.strictEqual(propSettlement.charityAllocated, false);
assert.strictEqual(propSettlement.memberBreakdown[0].refundAmount, 4000);
assert.strictEqual(propSettlement.memberBreakdown[1].refundAmount, 2500);
assert.strictEqual(propSettlement.memberBreakdown[2].refundAmount, 3500);

// 6. Settlement: Equal split
const eqSettlement = calculateSettlementPreview(sampleGroup, 'equal');
assert.strictEqual(eqSettlement.charityAllocated, false);
const eqSum = eqSettlement.memberBreakdown.reduce((s, m) => s + m.refundAmount, 0);
assert.strictEqual(Math.round(eqSum * 100), 1000000);

// 7. Settlement: Charity rule (< ₹50 remaining)
const smallRemainderGroup = {
  totalContributed: 1000,
  totalSpent: 958,
  currentBalance: 42,
  members: [
    { user: 'u1', totalContributed: 500, totalSpent: 479, remainingBalance: 21 },
    { user: 'u2', totalContributed: 500, totalSpent: 479, remainingBalance: 21 },
  ],
};
const charitySettlement = calculateSettlementPreview(smallRemainderGroup, 'proportional');
assert.strictEqual(charitySettlement.charityAllocated, true);
assert.strictEqual(charitySettlement.charityAmount, 42);
assert.strictEqual(charitySettlement.memberBreakdown[0].refundAmount, 0);
assert.strictEqual(charitySettlement.memberBreakdown[1].refundAmount, 0);

console.log('All 7 core logic assertions passed!');
