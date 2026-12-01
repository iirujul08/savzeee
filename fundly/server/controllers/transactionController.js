const Transaction = require('../models/Transaction');
const SavingsGoal = require('../models/SavingsGoal');
const TripGroup = require('../models/TripGroup');
const SpendingRequest = require('../models/SpendingRequest');
const GroupInvitation = require('../models/GroupInvitation');
const asyncHandler = require('../utils/asyncHandler');
const { roundMoney } = require('../utils/currency');

exports.getTransactions = asyncHandler(async (req, res) => {
  const { type, status } = req.query;

  const query = {
    $or: [{ user: req.user._id }, { participants: req.user._id }],
  };

  if (type && Transaction.TRANSACTION_TYPES.includes(type)) {
    query.type = type;
  }

  if (status && Transaction.TRANSACTION_STATUSES.includes(status)) {
    query.status = status;
  }

  const transactions = await Transaction.find(query)
    .populate('user', 'name email avatarInitials')
    .populate('goal', 'name category')
    .populate('group', 'name destination')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({
    success: true,
    transactions,
  });
});

exports.getDashboardSummary = asyncHandler(async (req, res) => {
  const [goals, groups, pendingInvitations, recentTransactions] =
    await Promise.all([
      SavingsGoal.find({ user: req.user._id }).sort({ createdAt: -1 }),
      TripGroup.find({ 'members.user': req.user._id })
        .populate('members.user', 'name email avatarInitials')
        .sort({ startDate: 1 }),
      GroupInvitation.find({ inviteeUser: req.user._id, status: 'pending' })
        .populate('group', 'name destination startDate')
        .populate('inviter', 'name email'),
      Transaction.find({
        $or: [{ user: req.user._id }, { participants: req.user._id }],
      })
        .populate('user', 'name avatarInitials')
        .populate('goal', 'name')
        .populate('group', 'name')
        .sort({ createdAt: -1 })
        .limit(6),
    ]);

  const totalPersonalSavings = roundMoney(
    goals.reduce((sum, g) => sum + g.currentAmount, 0)
  );
  const activeGoalsCount = goals.filter((g) => g.status === 'active').length;

  let totalGroupContributions = 0;
  for (const g of groups) {
    const me = g.members.find(
      (m) => m.user && m.user._id.toString() === req.user._id.toString()
    );
    if (me) {
      totalGroupContributions += me.totalContributed;
    }
  }
  totalGroupContributions = roundMoney(totalGroupContributions);

  const activeTrips = groups.filter((g) => g.status !== 'Completed');

  const pendingApprovals = await SpendingRequest.find({
    status: 'pending',
    allocations: {
      $elemMatch: {
        owner: req.user._id,
        status: 'pending',
      },
    },
  })
    .populate('group', 'name destination')
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials')
    .sort({ createdAt: -1 });

  const enrichedGoals = goals.slice(0, 4).map((g) => {
    const obj = g.toObject();
    return {
      ...obj,
      remainingAmount: Math.max(0, roundMoney(g.targetAmount - g.currentAmount)),
      progressPercentage:
        g.targetAmount > 0
          ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 1000) / 10)
          : 0,
    };
  });

  res.json({
    success: true,
    stats: {
      totalPersonalSavings,
      activeGoalsCount,
      totalGroupContributions,
      activeTripsCount: activeTrips.length,
      pendingApprovalsCount: pendingApprovals.length,
      pendingInvitationsCount: pendingInvitations.length,
    },
    goals: enrichedGoals,
    upcomingTrips: activeTrips.slice(0, 4),
    pendingApprovals,
    pendingInvitations,
    recentTransactions,
  });
});
