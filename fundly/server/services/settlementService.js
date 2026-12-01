const TripGroup = require('../models/TripGroup');
const SpendingRequest = require('../models/SpendingRequest');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { roundMoney, formatINR } = require('../utils/currency');

const CHARITY_THRESHOLD_INR = 50;

/**
 * Modular settlement strategies.
 * - proportional (default): each member receives their exact unspent remaining balance.
 * - equal: remaining pool is split equally among members who contributed to the group.
 */
const settlementStrategies = {
  proportional: (members, remainingPool) => {
    return members.map((m) => ({
      user: m.user,
      originalContributed: roundMoney(m.totalContributed),
      totalSpent: roundMoney(m.totalSpent),
      unspentBalance: roundMoney(m.remainingBalance),
      refundAmount: roundMoney(m.remainingBalance),
    }));
  },

  equal: (members, remainingPool) => {
    const contributors = members.filter((m) => m.totalContributed > 0);
    if (contributors.length === 0 || remainingPool <= 0) {
      return members.map((m) => ({
        user: m.user,
        originalContributed: roundMoney(m.totalContributed),
        totalSpent: roundMoney(m.totalSpent),
        unspentBalance: roundMoney(m.remainingBalance),
        refundAmount: 0,
      }));
    }

    const poolPaise = Math.round(remainingPool * 100);
    const basePaise = Math.floor(poolPaise / contributors.length);
    let remainderPaise = poolPaise - basePaise * contributors.length;

    const refundMap = new Map();
    for (const c of contributors) {
      const extra = remainderPaise > 0 ? 1 : 0;
      if (remainderPaise > 0) remainderPaise -= 1;
      refundMap.set(c.user.toString(), (basePaise + extra) / 100);
    }

    return members.map((m) => ({
      user: m.user,
      originalContributed: roundMoney(m.totalContributed),
      totalSpent: roundMoney(m.totalSpent),
      unspentBalance: roundMoney(m.remainingBalance),
      refundAmount: refundMap.get(m.user.toString()) || 0,
    }));
  },
};

/**
 * Computes a transparent settlement preview without mutating database state.
 */
function calculateSettlementPreview(group, policy = 'proportional') {
  const strategy = settlementStrategies[policy];
  if (!strategy) {
    throw new AppError(
      'Invalid settlement policy. Choose "proportional" or "equal".',
      400
    );
  }

  const remainingPool = roundMoney(group.currentBalance);
  const charityAllocated = remainingPool > 0 && remainingPool < CHARITY_THRESHOLD_INR;

  let memberBreakdown;
  if (charityAllocated || remainingPool === 0) {
    memberBreakdown = group.members.map((m) => ({
      user: m.user,
      originalContributed: roundMoney(m.totalContributed),
      totalSpent: roundMoney(m.totalSpent),
      unspentBalance: roundMoney(m.remainingBalance),
      refundAmount: 0,
    }));
  } else {
    memberBreakdown = strategy(group.members, remainingPool);
  }

  return {
    policy,
    totalContributed: roundMoney(group.totalContributed),
    totalSpent: roundMoney(group.totalSpent),
    remainingPool,
    charityThreshold: CHARITY_THRESHOLD_INR,
    charityAllocated,
    charityAmount: charityAllocated ? remainingPool : 0,
    charityNote: charityAllocated
      ? `Remaining balance (${formatINR(remainingPool)}) is under ₹50 and is allocated to simulated charity.`
      : '',
    memberBreakdown,
  };
}

/**
 * Finalizes trip settlement, marks trip as Completed, zeroes group wallet balance,
 * rejects any lingering pending requests, and records refund or charity transactions.
 */
async function finalizeTripSettlement(groupId, adminUserId, policy = 'proportional') {
  const group = await TripGroup.findById(groupId);
  if (!group) {
    throw new AppError('Trip group not found.', 404);
  }

  const adminMember = group.members.find(
    (m) => m.user.toString() === adminUserId.toString()
  );
  if (!adminMember || adminMember.role !== 'admin') {
    throw new AppError('Only the group admin can settle and complete this trip.', 403);
  }

  if (group.status === 'Completed') {
    throw new AppError('This trip has already been completed and settled.', 400);
  }

  const preview = calculateSettlementPreview(group, policy);

  // Cancel any still-pending spending requests
  const pendingRequests = await SpendingRequest.find({
    group: group._id,
    status: 'pending',
  });

  for (const reqDoc of pendingRequests) {
    reqDoc.status = 'rejected';
    reqDoc.rejectedAt = new Date();
    reqDoc.rejectionReason = 'Trip was completed and settled by admin.';
    await reqDoc.save();

    await Transaction.updateOne(
      { spendingRequest: reqDoc._id, status: 'pending' },
      { $set: { status: 'rejected' } }
    );
  }

  // Record simulated refund or charity allocation transactions
  if (preview.charityAllocated && preview.charityAmount > 0) {
    await Transaction.create({
      type: 'charity_allocation',
      amount: preview.charityAmount,
      status: 'completed',
      description: `Simulated charity allocation for remaining balance under ₹50 (${group.name})`,
      user: adminUserId,
      participants: group.members.map((m) => m.user),
      group: group._id,
      isSimulated: true,
    });
  } else {
    for (const item of preview.memberBreakdown) {
      if (item.refundAmount > 0) {
        await Transaction.create({
          type: 'refund',
          amount: item.refundAmount,
          status: 'completed',
          description: `Simulated trip settlement refund (${policy}) from ${group.name}`,
          user: item.user,
          participants: [item.user],
          group: group._id,
          isSimulated: true,
        });
      }
    }
  }

  // Zero out wallet balances and finalize group state
  group.currentBalance = 0;
  group.members.forEach((m) => {
    m.remainingBalance = 0;
  });
  group.status = 'Completed';
  group.settlementSummary = {
    policy: preview.policy,
    settledAt: new Date(),
    settledBy: adminUserId,
    totalContributed: preview.totalContributed,
    totalSpent: preview.totalSpent,
    remainingPool: preview.remainingPool,
    charityAllocated: preview.charityAllocated,
    charityAmount: preview.charityAmount,
    charityNote: preview.charityNote,
    memberBreakdown: preview.memberBreakdown,
  };

  await group.save();

  // Notify all members
  const notifications = group.members.map((m) => ({
    user: m.user,
    type: 'trip_settled',
    title: `${group.name} Completed & Settled`,
    message: preview.charityAllocated
      ? `Trip settled. Remaining ${formatINR(preview.charityAmount)} (< ₹50) allocated to simulated charity.`
      : `Trip settled using ${policy} distribution. Check the settlement breakdown.`,
    link: `/groups/${group._id}`,
    relatedGroup: group._id,
  }));

  if (notifications.length > 0) {
    await Notification.insertMany(notifications);
  }

  return group;
}

module.exports = {
  CHARITY_THRESHOLD_INR,
  calculateSettlementPreview,
  finalizeTripSettlement,
};
