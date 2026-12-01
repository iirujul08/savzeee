const mongoose = require('mongoose');
const TripGroup = require('../models/TripGroup');
const SpendingPermission = require('../models/SpendingPermission');
const SpendingRequest = require('../models/SpendingRequest');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const { isTransactionsSupported } = require('../config/db');
const { roundMoney, formatINR } = require('../utils/currency');

/**
 * Evaluates whether a SpendingPermission automatically authorizes a given slice amount.
 */
function evaluatePermissionForSlice(permission, sliceAmount) {
  if (!permission || !permission.isActive) {
    return {
      status: 'pending',
      authorizationMode: permission ? permission.mode : 'ASK_EVERY_TIME',
      permissionId: null,
    };
  }

  const { mode, maxTransactions, usedTransactions, maxAmountPerTx } = permission;

  if (mode === 'ASK_EVERY_TIME' || mode === 'NO_AUTHORIZATION') {
    return {
      status: 'pending',
      authorizationMode: mode,
      permissionId: null,
    };
  }

  if (mode === 'LIMITED_TRANSACTIONS') {
    const withinTxLimit =
      typeof maxTransactions === 'number' && usedTransactions < maxTransactions;
    const withinAmountLimit =
      maxAmountPerTx == null || sliceAmount <= maxAmountPerTx;

    if (withinTxLimit && withinAmountLimit) {
      return {
        status: 'auto_approved',
        authorizationMode: 'LIMITED_TRANSACTIONS',
        permissionId: permission._id,
      };
    }

    return {
      status: 'pending',
      authorizationMode: 'LIMITED_TRANSACTIONS',
      permissionId: null,
    };
  }

  if (mode === 'AMOUNT_LIMITED') {
    const withinAmountLimit =
      typeof maxAmountPerTx === 'number' && sliceAmount <= maxAmountPerTx;
    const withinTxLimit =
      maxTransactions == null || usedTransactions < maxTransactions;

    if (withinAmountLimit && withinTxLimit) {
      return {
        status: 'auto_approved',
        authorizationMode: 'AMOUNT_LIMITED',
        permissionId: permission._id,
      };
    }

    return {
      status: 'pending',
      authorizationMode: 'AMOUNT_LIMITED',
      permissionId: null,
    };
  }

  return {
    status: 'pending',
    authorizationMode: 'ASK_EVERY_TIME',
    permissionId: null,
  };
}

/**
 * Allocates a requested spending amount across group members' remaining unspent funds.
 * 1. Requester's own unspent balance is allocated first (always auto-authorized).
 * 2. Any remainder is distributed proportionally across other members with positive balances
 *    using exact paise arithmetic (largest-remainder method) so sums match to the paisa.
 */
async function buildAllocationsForRequest(group, requesterId, requestedAmount) {
  const amountPaise = Math.round(requestedAmount * 100);
  const groupBalancePaise = Math.round(group.currentBalance * 100);

  if (amountPaise > groupBalancePaise) {
    throw new AppError(
      `Insufficient group balance. Available: ${formatINR(group.currentBalance)}.`,
      400
    );
  }

  const allocations = [];
  const requesterMember = group.members.find(
    (m) => m.user.toString() === requesterId.toString()
  );

  if (!requesterMember) {
    throw new AppError('You are not a member of this trip group.', 403);
  }

  let remainingPaise = amountPaise;
  const requesterAvailPaise = Math.round(requesterMember.remainingBalance * 100);

  if (requesterAvailPaise > 0) {
    const ownSlicePaise = Math.min(requesterAvailPaise, remainingPaise);
    if (ownSlicePaise > 0) {
      allocations.push({
        owner: requesterMember.user,
        amount: ownSlicePaise / 100,
        status: 'auto_approved',
        authorizationMode: 'OWN_FUNDS',
        permissionId: null,
        decidedAt: new Date(),
        decisionNote: 'Requester own contribution',
      });
      remainingPaise -= ownSlicePaise;
    }
  }

  if (remainingPaise > 0) {
    const otherMembers = group.members
      .filter(
        (m) =>
          m.user.toString() !== requesterId.toString() &&
          Math.round(m.remainingBalance * 100) > 0
      )
      .map((m) => ({
        user: m.user,
        availPaise: Math.round(m.remainingBalance * 100),
      }));

    const totalOtherPaise = otherMembers.reduce((sum, m) => sum + m.availPaise, 0);

    if (totalOtherPaise < remainingPaise) {
      throw new AppError(
        'Group member balances are insufficient to cover this request.',
        400
      );
    }

    // Proportional allocation in paise with largest-remainder adjustment
    const rawShares = otherMembers.map((m) => {
      const exact = (remainingPaise * m.availPaise) / totalOtherPaise;
      const floored = Math.min(m.availPaise, Math.floor(exact));
      return {
        user: m.user,
        availPaise: m.availPaise,
        allocatedPaise: floored,
        remainder: exact - floored,
      };
    });

    let allocatedSum = rawShares.reduce((s, r) => s + r.allocatedPaise, 0);
    let shortfall = remainingPaise - allocatedSum;

    rawShares.sort((a, b) => b.remainder - a.remainder);
    let idx = 0;
    while (shortfall > 0 && idx < rawShares.length) {
      if (rawShares[idx].allocatedPaise < rawShares[idx].availPaise) {
        rawShares[idx].allocatedPaise += 1;
        shortfall -= 1;
      }
      idx += 1;
      if (idx === rawShares.length && shortfall > 0) {
        idx = 0;
      }
    }

    const ownerIds = rawShares
      .filter((s) => s.allocatedPaise > 0)
      .map((s) => s.user);

    const permissions = await SpendingPermission.find({
      group: group._id,
      owner: { $in: ownerIds },
      grantee: requesterId,
    });

    const permMap = new Map(
      permissions.map((p) => [p.owner.toString(), p])
    );

    for (const share of rawShares) {
      if (share.allocatedPaise <= 0) continue;
      const sliceAmount = share.allocatedPaise / 100;
      const permission = permMap.get(share.user.toString());
      const evalResult = evaluatePermissionForSlice(permission, sliceAmount);

      allocations.push({
        owner: share.user,
        amount: sliceAmount,
        status: evalResult.status,
        authorizationMode: evalResult.authorizationMode,
        permissionId: evalResult.permissionId,
        decidedAt: evalResult.status === 'auto_approved' ? new Date() : null,
        decisionNote:
          evalResult.status === 'auto_approved'
            ? `Auto-authorized via ${evalResult.authorizationMode}`
            : '',
      });
    }
  }

  return allocations;
}

/**
 * Executes an approved spending request atomically.
 * Uses MongoDB multi-document transactions on replica sets, and atomic conditional
 * updates on standalone MongoDB instances to prevent double spending.
 */
async function executeApprovedSpending(requestId, session = null) {
  const opts = session ? { session } : {};

  // Atomically claim the pending request so concurrent approvals cannot execute twice
  const request = await SpendingRequest.findOneAndUpdate(
    { _id: requestId, status: 'pending' },
    { $set: { status: 'approved', executedAt: new Date() } },
    { new: true, ...opts }
  );

  if (!request) {
    throw new AppError('This spending request has already been processed.', 409);
  }

  try {
    // Verify all allocations are either approved or auto_approved
    const hasPendingOrRejected = request.allocations.some(
      (a) => a.status !== 'approved' && a.status !== 'auto_approved'
    );
    if (hasPendingOrRejected) {
      throw new AppError('Not all required approvals have been received.', 400);
    }

    // Consume any permission transaction counters atomically
    for (const alloc of request.allocations) {
      if (alloc.status === 'auto_approved' && alloc.permissionId) {
        const perm = await SpendingPermission.findOne(
          { _id: alloc.permissionId },
          null,
          opts
        );
        if (!perm || !perm.isActive || perm.mode === 'NO_AUTHORIZATION') {
          throw new AppError(
            'A pre-authorization used by this request was revoked before execution.',
            409
          );
        }
        if (perm.maxTransactions != null) {
          const updatedPerm = await SpendingPermission.findOneAndUpdate(
            {
              _id: perm._id,
              isActive: true,
              usedTransactions: { $lt: perm.maxTransactions },
            },
            { $inc: { usedTransactions: 1 } },
            { new: true, ...opts }
          );
          if (!updatedPerm) {
            throw new AppError(
              'A limited-transaction authorization expired before execution.',
              409
            );
          }
        }
      }
    }

    // Atomically verify balances and deduct from group + each allocated member
    const balanceFilter = {
      _id: request.group,
      status: { $ne: 'Completed' },
      currentBalance: { $gte: request.amount },
      $and: request.allocations.map((a) => ({
        members: {
          $elemMatch: {
            user: a.owner,
            remainingBalance: { $gte: a.amount },
          },
        },
      })),
    };

    const incFields = {
      totalSpent: request.amount,
      currentBalance: -request.amount,
    };
    const arrayFilters = [];

    request.allocations.forEach((a, idx) => {
      const alias = `m${idx}`;
      incFields[`members.$[${alias}].totalSpent`] = a.amount;
      incFields[`members.$[${alias}].remainingBalance`] = -a.amount;
      arrayFilters.push({ [`${alias}.user`]: a.owner });
    });

    const updatedGroup = await TripGroup.findOneAndUpdate(
      balanceFilter,
      { $inc: incFields },
      { arrayFilters, new: true, ...opts }
    );

    if (!updatedGroup) {
      throw new AppError(
        'Insufficient member or group balance to complete this spending request (or trip already completed).',
        409
      );
    }

    // Round floating point balances cleanly if needed
    updatedGroup.totalSpent = roundMoney(updatedGroup.totalSpent);
    updatedGroup.currentBalance = roundMoney(updatedGroup.currentBalance);
    updatedGroup.members.forEach((m) => {
      m.totalSpent = roundMoney(m.totalSpent);
      m.remainingBalance = Math.max(0, roundMoney(m.remainingBalance));
    });
    await updatedGroup.save(opts);

    // Update or create Transaction record
    const existingTx = await Transaction.findOne(
      { spendingRequest: request._id },
      null,
      opts
    );

    const participants = Array.from(
      new Set([
        request.requester.toString(),
        ...request.allocations.map((a) => a.owner.toString()),
      ])
    );

    if (existingTx) {
      existingTx.status = 'completed';
      await existingTx.save(opts);
    } else {
      await Transaction.create(
        [
          {
            type: 'group_spending',
            amount: request.amount,
            status: 'completed',
            description: `${request.purpose} (${updatedGroup.name})`,
            user: request.requester,
            participants,
            group: updatedGroup._id,
            spendingRequest: request._id,
            isSimulated: true,
          },
        ],
        opts
      );
    }

    // Notify requester if it wasn't instant self-only
    await Notification.create(
      [
        {
          user: request.requester,
          type: 'spending_approved',
          title: 'Spending Request Executed',
          message: `${formatINR(request.amount)} for "${request.purpose}" in ${updatedGroup.name} has been approved and deducted.`,
          link: `/groups/${updatedGroup._id}`,
          relatedGroup: updatedGroup._id,
        },
      ],
      opts
    );

    return { request, group: updatedGroup };
  } catch (err) {
    // Rollback status to pending on standalone MongoDB when transaction isn't active
    if (!session) {
      await SpendingRequest.updateOne(
        { _id: requestId, status: 'approved' },
        { $set: { status: 'pending', executedAt: null } }
      );
    }
    throw err;
  }
}

async function runSpendingExecution(requestId) {
  if (isTransactionsSupported()) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await executeApprovedSpending(requestId, session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
  return executeApprovedSpending(requestId, null);
}

module.exports = {
  evaluatePermissionForSlice,
  buildAllocationsForRequest,
  runSpendingExecution,
};
