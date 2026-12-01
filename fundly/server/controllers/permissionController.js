const SpendingPermission = require('../models/SpendingPermission');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { assertValidObjectId, parsePositiveAmount } = require('../utils/validators');

exports.updatePermission = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'permission ID');

  const permission = await SpendingPermission.findById(req.params.id);
  if (!permission) {
    throw new AppError('Spending permission not found.', 404);
  }

  if (permission.owner.toString() !== req.user._id.toString()) {
    throw new AppError(
      'Only the fund owner can modify this spending permission.',
      403
    );
  }

  const { mode, maxTransactions, maxAmountPerTx } = req.body;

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

  permission.mode = mode;
  permission.maxTransactions = parsedMaxTx;
  permission.maxAmountPerTx = parsedMaxAmount;
  permission.usedTransactions = 0;
  permission.isActive = mode !== 'NO_AUTHORIZATION';
  permission.revokedAt = permission.isActive ? null : new Date();
  await permission.save();

  const populated = await SpendingPermission.findById(permission._id)
    .populate('owner', 'name email avatarInitials')
    .populate('grantee', 'name email avatarInitials');

  res.json({
    success: true,
    permission: populated,
  });
});

exports.revokePermission = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'permission ID');

  const permission = await SpendingPermission.findById(req.params.id);
  if (!permission) {
    throw new AppError('Spending permission not found.', 404);
  }

  if (permission.owner.toString() !== req.user._id.toString()) {
    throw new AppError(
      'Only the fund owner can revoke this spending permission.',
      403
    );
  }

  permission.mode = 'NO_AUTHORIZATION';
  permission.isActive = false;
  permission.maxTransactions = null;
  permission.maxAmountPerTx = null;
  permission.revokedAt = new Date();
  await permission.save();

  await Notification.create({
    user: permission.grantee,
    type: 'permission_updated',
    title: 'Authorization Revoked',
    message: `${req.user.name} revoked pre-authorization on their group funds.`,
    link: `/groups/${permission.group}`,
    relatedGroup: permission.group,
  });

  res.json({
    success: true,
    permission,
  });
});
