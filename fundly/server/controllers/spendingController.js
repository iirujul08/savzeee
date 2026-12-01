const SpendingRequest = require('../models/SpendingRequest');
const TripGroup = require('../models/TripGroup');
const Transaction = require('../models/Transaction');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { assertValidObjectId } = require('../utils/validators');
const { runSpendingExecution } = require('../services/spendingService');
const { formatINR } = require('../utils/currency');

exports.getMySpendingRequests = asyncHandler(async (req, res) => {
  const userGroups = await TripGroup.find({ 'members.user': req.user._id }).select(
    '_id'
  );
  const groupIds = userGroups.map((g) => g._id);

  const requests = await SpendingRequest.find({ group: { $in: groupIds } })
    .populate('group', 'name destination status currentBalance')
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials')
    .populate('rejectedBy', 'name email')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    spendingRequests: requests,
  });
});

exports.approveSpendingRequest = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'spending request ID');

  const request = await SpendingRequest.findById(req.params.id);
  if (!request) {
    throw new AppError('Spending request not found.', 404);
  }

  if (request.status !== 'pending') {
    throw new AppError(
      `This spending request has already been ${request.status}.`,
      400
    );
  }

  const group = await TripGroup.findById(request.group);
  if (!group || group.status === 'Completed') {
    throw new AppError(
      'Cannot approve spending for a completed or missing trip.',
      400
    );
  }

  const allocation = request.allocations.find(
    (a) => a.owner.toString() === req.user._id.toString()
  );

  if (!allocation) {
    throw new AppError(
      'You are not an affected fund owner on this spending request.',
      403
    );
  }

  if (allocation.status !== 'pending') {
    throw new AppError(
      `Your portion is already marked as ${allocation.status.replace('_', ' ')}.`,
      400
    );
  }

  allocation.status = 'approved';
  allocation.decidedAt = new Date();
  allocation.decisionNote = req.body.note ? req.body.note.trim() : 'Approved manually';
  await request.save();

  const allSatisfied = request.allocations.every(
    (a) => a.status === 'approved' || a.status === 'auto_approved'
  );

  let executed = false;
  if (allSatisfied) {
    await runSpendingExecution(request._id);
    executed = true;
  }

  const updated = await SpendingRequest.findById(request._id)
    .populate('group', 'name destination status currentBalance')
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials');

  res.json({
    success: true,
    executed,
    spendingRequest: updated,
  });
});

exports.rejectSpendingRequest = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'spending request ID');

  const request = await SpendingRequest.findById(req.params.id);
  if (!request) {
    throw new AppError('Spending request not found.', 404);
  }

  if (request.status !== 'pending') {
    throw new AppError(
      `This spending request has already been ${request.status}.`,
      400
    );
  }

  const allocation = request.allocations.find(
    (a) => a.owner.toString() === req.user._id.toString()
  );

  if (!allocation) {
    throw new AppError(
      'Only an affected fund owner can reject this spending request.',
      403
    );
  }

  if (allocation.status !== 'pending') {
    throw new AppError(
      'You can only reject a request where your approval is currently pending.',
      400
    );
  }

  const reason = (req.body.reason || 'Rejected by fund owner').trim();

  allocation.status = 'rejected';
  allocation.decidedAt = new Date();
  allocation.decisionNote = reason;

  request.status = 'rejected';
  request.rejectedBy = req.user._id;
  request.rejectedAt = new Date();
  request.rejectionReason = reason;
  await request.save();

  await Transaction.updateOne(
    { spendingRequest: request._id, status: 'pending' },
    { $set: { status: 'rejected' } }
  );

  const group = await TripGroup.findById(request.group);
  await Notification.create({
    user: request.requester,
    type: 'spending_rejected',
    title: 'Spending Request Rejected',
    message: `${req.user.name} rejected your ${formatINR(request.amount)} request for "${request.purpose}"${group ? ` in ${group.name}` : ''}. No funds were deducted.`,
    link: group ? `/groups/${group._id}` : '/spending-requests',
    relatedGroup: request.group,
  });

  const updated = await SpendingRequest.findById(request._id)
    .populate('group', 'name destination status currentBalance')
    .populate('requester', 'name email avatarInitials')
    .populate('allocations.owner', 'name email avatarInitials')
    .populate('rejectedBy', 'name email');

  res.json({
    success: true,
    spendingRequest: updated,
  });
});
