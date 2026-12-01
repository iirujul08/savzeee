const GroupInvitation = require('../models/GroupInvitation');
const TripGroup = require('../models/TripGroup');
const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { assertValidObjectId } = require('../utils/validators');

exports.getMyInvitations = asyncHandler(async (req, res) => {
  const invitations = await GroupInvitation.find({
    inviteeUser: req.user._id,
    status: 'pending',
  })
    .populate('group', 'name destination startDate endDate targetBudget status')
    .populate('inviter', 'name email avatarInitials')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    invitations,
  });
});

exports.respondToInvitation = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'invitation ID');
  const { action } = req.body;

  if (!['accept', 'reject'].includes(action)) {
    throw new AppError('Action must be either "accept" or "reject".', 400);
  }

  const invitation = await GroupInvitation.findOne({
    _id: req.params.id,
    inviteeUser: req.user._id,
  });

  if (!invitation) {
    throw new AppError('Invitation not found.', 404);
  }

  if (invitation.status !== 'pending') {
    throw new AppError('This invitation has already been responded to.', 400);
  }

  const group = await TripGroup.findById(invitation.group);
  if (!group) {
    throw new AppError('Associated trip group no longer exists.', 404);
  }

  if (action === 'accept') {
    if (group.status === 'Completed') {
      throw new AppError('Cannot join a trip that is already completed.', 400);
    }

    const alreadyMember = group.members.some(
      (m) => m.user.toString() === req.user._id.toString()
    );

    if (!alreadyMember) {
      group.members.push({
        user: req.user._id,
        role: 'member',
        totalContributed: 0,
        totalSpent: 0,
        remainingBalance: 0,
      });
      await group.save();
    }

    invitation.status = 'accepted';
  } else {
    invitation.status = 'rejected';
  }

  invitation.respondedAt = new Date();
  await invitation.save();

  await Notification.create({
    user: invitation.inviter,
    type: 'invitation_response',
    title: `Invitation ${action === 'accept' ? 'Accepted' : 'Declined'}`,
    message: `${req.user.name} ${action === 'accept' ? 'joined' : 'declined'} "${group.name}".`,
    link: `/groups/${group._id}`,
    relatedGroup: group._id,
  });

  res.json({
    success: true,
    invitation,
  });
});
