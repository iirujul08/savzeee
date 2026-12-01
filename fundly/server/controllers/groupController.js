const TripGroup = require('../models/TripGroup');
const User = require('../models/User');
const GroupInvitation = require('../models/GroupInvitation');
const GroupContribution = require('../models/GroupContribution');
const SpendingPermission = require('../models/SpendingPermission');
const SpendingRequest = require('../models/SpendingRequest');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { roundMoney, formatINR } = require('../utils/currency');
const { assertValidObjectId, parsePositiveAmount } = require('../utils/validators');
const {
  buildAllocationsForRequest,
  runSpendingExecution,
} = require('../services/spendingService');
const {
  calculateSettlementPreview,
  finalizeTripSettlement,
} = require('../services/settlementService');

const POPULATE_GROUP = [
  { path: 'creator', select: 'name email avatarInitials' },
  { path: 'members.user', select: 'name email avatarInitials' },
  { path: 'settlementSummary.memberBreakdown.user', select: 'name email avatarInitials' },
  { path: 'settlementSummary.settledBy', select: 'name email' },
];

async function findGroupAndVerifyMembership(groupId, userId) {
  assertValidObjectId(groupId, 'group ID');
  const group = await TripGroup.findById(groupId);
  if (!group) {
    throw new AppError('Trip group not found.', 404);
  }
  const member = group.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  if (!member) {
    throw new AppError('You do not have access to this trip group.', 403);
  }
  return { group, member };
}

exports.createGroup = asyncHandler(async (req, res) => {
  const { name, destination, startDate, endDate, targetBudget, description, status } =
    req.body;

  if (!name || !destination || !startDate || !endDate || !targetBudget) {
    throw new AppError(
      'Trip name, destination, start date, end date, and target budget are required.',
      400
    );
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError('Please provide valid trip start and end dates.', 400);
  }
  if (end < start) {
    throw new AppError('End date cannot be earlier than start date.', 400);
  }

  const parsedBudget = parsePositiveAmount(targetBudget, 'Target budget');
  const allowedInitialStatus = ['Planning', 'Active'].includes(status)
    ? status
    : 'Planning';

  const group = await TripGroup.create({
    name: name.trim(),
    destination: destination.trim(),
    startDate: start,
    endDate: end,
    targetBudget: parsedBudget,
    description: description ? description.trim() : '',
    creator: req.user._id,
    status: allowedInitialStatus,
    members: [
      {
        user: req.user._id,
        role: 'admin',
        totalContributed: 0,
        totalSpent: 0,
        remainingBalance: 0,
      },
    ],
  });

  const populated = await TripGroup.findById(group._id).populate(POPULATE_GROUP);

  res.status(201).json({
    success: true,
    group: populated,
  });
});

exports.getGroups = asyncHandler(async (req, res) => {
  const groups = await TripGroup.find({ 'members.user': req.user._id })
    .populate(POPULATE_GROUP)
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    groups,
  });
});

exports.getGroupById = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  const [populatedGroup, contributions, invitations, spendingRequests] =
    await Promise.all([
      TripGroup.findById(group._id).populate(POPULATE_GROUP),
      GroupContribution.find({ group: group._id })
        .populate('user', 'name email avatarInitials')
        .sort({ createdAt: -1 }),
      GroupInvitation.find({ group: group._id, status: 'pending' })
        .populate('inviteeUser', 'name email')
        .populate('inviter', 'name email')
        .sort({ createdAt: -1 }),
      SpendingRequest.find({ group: group._id })
        .populate('requester', 'name email avatarInitials')
        .populate('allocations.owner', 'name email avatarInitials')
        .populate('rejectedBy', 'name email')
        .sort({ createdAt: -1 }),
    ]);

  res.json({
    success: true,
    group: populatedGroup,
    contributions,
    pendingInvitations: invitations,
    spendingRequests,
  });
});

exports.updateGroupStatus = asyncHandler(async (req, res) => {
  const { group, member } = await findGroupAndVerifyMembership(
    req.params.id,
    req.user._id
  );

  if (member.role !== 'admin') {
    throw new AppError('Only the group admin can update trip status.', 403);
  }

  if (group.status === 'Completed') {
    throw new AppError('Completed trips cannot be reopened.', 400);
  }

  const { status } = req.body;
  if (!['Planning', 'Active'].includes(status)) {
    throw new AppError('Status can only be changed to Planning or Active here. Use settlement to complete the trip.', 400);
  }

  group.status = status;
  await group.save();

  const populated = await TripGroup.findById(group._id).populate(POPULATE_GROUP);

  res.json({
    success: true,
    group: populated,
  });
});

exports.inviteMember = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  if (group.status === 'Completed') {
    throw new AppError('Cannot invite members to a completed trip.', 400);
  }

  const email = (req.body.email || '').trim().toLowerCase();
  if (!email) {
    throw new AppError('Member email address is required.', 400);
  }

  const invitee = await User.findOne({ email });
  if (!invitee) {
    throw new AppError(
      'No registered Fundly user found with that email address.',
      404
    );
  }

  const alreadyMember = group.members.some(
    (m) => m.user.toString() === invitee._id.toString()
  );
  if (alreadyMember) {
    throw new AppError(`${invitee.name} is already a member of this group.`, 400);
  }

  const existingInvite = await GroupInvitation.findOne({
    group: group._id,
    inviteeUser: invitee._id,
    status: 'pending',
  });
  if (existingInvite) {
    throw new AppError(
      `A pending invitation has already been sent to ${invitee.email}.`,
      409
    );
  }

  const invitation = await GroupInvitation.create({
    group: group._id,
    inviter: req.user._id,
    inviteeEmail: invitee.email,
    inviteeUser: invitee._id,
    status: 'pending',
  });

  await Notification.create({
    user: invitee._id,
    type: 'group_invitation',
    title: 'New Trip Group Invitation',
    message: `${req.user.name} invited you to join "${group.name}" (${group.destination}).`,
    link: '/groups',
    relatedGroup: group._id,
  });

  const populatedInvite = await GroupInvitation.findById(invitation._id)
    .populate('inviteeUser', 'name email')
    .populate('inviter', 'name email');

  res.status(201).json({
    success: true,
    invitation: populatedInvite,
  });
});

exports.addGroupContribution = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  if (group.status === 'Completed') {
    throw new AppError('Cannot contribute to a completed trip.', 400);
  }

  const amount = parsePositiveAmount(req.body.amount, 'Contribution amount');
  const note = req.body.note ? req.body.note.trim() : '';

  // Atomic increment on both group totals and the contributing member's balance
  const updatedGroup = await TripGroup.findOneAndUpdate(
    {
      _id: group._id,
      status: { $ne: 'Completed' },
      'members.user': req.user._id,
    },
    {
      $inc: {
        totalContributed: amount,
        currentBalance: amount,
        'members.$.totalContributed': amount,
        'members.$.remainingBalance': amount,
      },
    },
    { new: true }
  );

  if (!updatedGroup) {
    throw new AppError('Unable to process contribution for this trip.', 400);
  }

  // Normalize rounding
  updatedGroup.totalContributed = roundMoney(updatedGroup.totalContributed);
  updatedGroup.currentBalance = roundMoney(updatedGroup.currentBalance);
  updatedGroup.members.forEach((m) => {
    m.totalContributed = roundMoney(m.totalContributed);
    m.remainingBalance = roundMoney(m.remainingBalance);
  });
  await updatedGroup.save();

  const contribution = await GroupContribution.create({
    group: group._id,
    user: req.user._id,
    amount,
    note: note || `Simulated contribution to ${group.name}`,
    isSimulated: true,
  });

  await Transaction.create({
    type: 'group_contribution',
    amount,
    status: 'completed',
    description: note || `Simulated contribution to ${group.name}`,
    user: req.user._id,
    participants: [req.user._id],
    group: group._id,
    isSimulated: true,
  });

  // Notify other group members
  const otherMemberIds = updatedGroup.members
    .filter((m) => m.user.toString() !== req.user._id.toString())
    .map((m) => m.user);

  if (otherMemberIds.length > 0) {
    await Notification.insertMany(
      otherMemberIds.map((uid) => ({
        user: uid,
        type: 'group_contribution',
        title: 'New Group Contribution',
        message: `${req.user.name} contributed ${formatINR(amount)} to ${group.name}.`,
        link: `/groups/${group._id}`,
        relatedGroup: group._id,
      }))
    );
  }

  const populatedGroup = await TripGroup.findById(updatedGroup._id).populate(
    POPULATE_GROUP
  );
  const populatedContribution = await GroupContribution.findById(
    contribution._id
  ).populate('user', 'name email avatarInitials');

  res.status(201).json({
    success: true,
    group: populatedGroup,
    contribution: populatedContribution,
  });
});

exports.getGroupPermissions = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  const permissions = await SpendingPermission.find({ group: group._id })
    .populate('owner', 'name email avatarInitials')
    .populate('grantee', 'name email avatarInitials')
    .sort({ updatedAt: -1 });

  res.json({
    success: true,
    permissions,
  });
});

exports.upsertGroupPermission = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  if (group.status === 'Completed') {
    throw new AppError('Cannot modify permissions on a completed trip.', 400);
  }

  const { granteeId, mode, maxTransactions, maxAmountPerTx } = req.body;
  assertValidObjectId(granteeId, 'grantee user ID');

  if (granteeId.toString() === req.user._id.toString()) {
    throw new AppError(
      'You cannot configure spending permission for yourself. You always control your own funds.',
      400
    );
  }

  const granteeMember = group.members.find(
    (m) => m.user.toString() === granteeId.toString()
  );
  if (!granteeMember) {
    throw new AppError('The selected user is not a member of this group.', 400);
  }

  if (!SpendingPermission.PERMISSION_MODES.includes(mode)) {
    throw new AppError('Invalid permission mode.', 400);
  }

  let parsedMaxTx = null;
  let parsedMaxAmount = null;

  if (mode === 'LIMITED_TRANSACTIONS') {
    const txNum = Number(maxTransactions);
    if (!Number.isInteger(txNum) || txNum < 1) {
      throw new AppError(
        'Transaction limit must be a whole number of at least 1.',
        400
      );
    }
    parsedMaxTx = txNum;
    if (maxAmountPerTx !== undefined && maxAmountPerTx !== null && maxAmountPerTx !== '') {
      parsedMaxAmount = parsePositiveAmount(maxAmountPerTx, 'Maximum amount per transaction');
    }
  } else if (mode === 'AMOUNT_LIMITED') {
    parsedMaxAmount = parsePositiveAmount(
      maxAmountPerTx,
      'Maximum amount per transaction'
    );
    if (maxTransactions !== undefined && maxTransactions !== null && maxTransactions !== '') {
      const txNum = Number(maxTransactions);
      if (!Number.isInteger(txNum) || txNum < 1) {
        throw new AppError(
          'Optional transaction limit must be a whole number of at least 1.',
          400
        );
      }
      parsedMaxTx = txNum;
    }
  }

  const isActive = mode !== 'NO_AUTHORIZATION';

  const permission = await SpendingPermission.findOneAndUpdate(
    {
      group: group._id,
      owner: req.user._id,
      grantee: granteeId,
    },
    {
      $set: {
        mode,
        maxTransactions: parsedMaxTx,
        maxAmountPerTx: parsedMaxAmount,
        usedTransactions: 0,
        isActive,
        revokedAt: isActive ? null : new Date(),
      },
    },
    { upsert: true, new: true, runValidators: true }
  )
    .populate('owner', 'name email avatarInitials')
    .populate('grantee', 'name email avatarInitials');

  await Notification.create({
    user: granteeId,
    type: 'permission_updated',
    title: 'Spending Permission Updated',
    message: `${req.user.name} set your spending permission on their funds in ${group.name} to ${mode.replace(/_/g, ' ')}.`,
    link: `/groups/${group._id}`,
    relatedGroup: group._id,
  });

  res.status(201).json({
    success: true,
    permission,
  });
});

exports.createSpendingRequest = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  if (group.status === 'Completed') {
    throw new AppError(
      'New spending requests cannot be created after trip completion.',
      400
    );
  }

  const amount = parsePositiveAmount(req.body.amount, 'Spending amount');
  const purpose = (req.body.purpose || '').trim();
  const category = (req.body.category || 'Trip Expense').trim();

  if (!purpose) {
    throw new AppError('Spending purpose is required.', 400);
  }

  const allocations = await buildAllocationsForRequest(
    group,
    req.user._id,
    amount
  );

  const allAutoApproved = allocations.every(
    (a) => a.status === 'auto_approved'
  );

  const spendingRequest = await SpendingRequest.create({
    group: group._id,
    requester: req.user._id,
    amount,
    purpose,
    category,
    allocations,
    status: 'pending',
    isAutoApproved: allAutoApproved,
  });

  const participants = Array.from(
    new Set([
      req.user._id.toString(),
      ...allocations.map((a) => a.owner.toString()),
    ])
  );

  await Transaction.create({
    type: 'group_spending',
    amount,
    status: 'pending',
    description: `${purpose} (${group.name})`,
    user: req.user._id,
    participants,
    group: group._id,
    spendingRequest: spendingRequest._id,
    isSimulated: true,
  });

  if (allAutoApproved) {
    await runSpendingExecution(spendingRequest._id);
  } else {
    // Notify owners whose approval is required
    const pendingOwners = allocations.filter((a) => a.status === 'pending');
    if (pendingOwners.length > 0) {
      await Notification.insertMany(
        pendingOwners.map((a) => ({
          user: a.owner,
          type: 'spending_approval_needed',
          title: 'Approval Required for Group Spending',
          message: `${req.user.name} requested ${formatINR(amount)} for "${purpose}" in ${group.name} (uses ${formatINR(a.amount)} of your contribution).`,
          link: '/spending-requests',
          relatedGroup: group._id,
        }))
      );
    }
  }

  const populatedRequest = await SpendingRequest.findById(spendingRequest._id)
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials')
    .populate('group', 'name destination');

  res.status(201).json({
    success: true,
    autoExecuted: allAutoApproved,
    spendingRequest: populatedRequest,
  });
});

exports.getGroupSpendingRequests = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  const requests = await SpendingRequest.find({ group: group._id })
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials')
    .populate('rejectedBy', 'name email')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    spendingRequests: requests,
  });
});

exports.getSettlementPreview = asyncHandler(async (req, res) => {
  const { group } = await findGroupAndVerifyMembership(req.params.id, req.user._id);

  const populatedGroup = await TripGroup.findById(group._id).populate(
    POPULATE_GROUP
  );

  if (populatedGroup.status === 'Completed' && populatedGroup.settlementSummary) {
    return res.json({
      success: true,
      isCompleted: true,
      settlement: populatedGroup.settlementSummary,
    });
  }

  const policy = req.query.policy || 'proportional';
  const preview = calculateSettlementPreview(populatedGroup, policy);

  res.json({
    success: true,
    isCompleted: false,
    settlement: preview,
  });
});

exports.settleGroupTrip = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'group ID');
  const policy = req.body.policy || 'proportional';

  const settledGroup = await finalizeTripSettlement(
    req.params.id,
    req.user._id,
    policy
  );

  const populated = await TripGroup.findById(settledGroup._id).populate(
    POPULATE_GROUP
  );

  res.json({
    success: true,
    group: populated,
  });
});
