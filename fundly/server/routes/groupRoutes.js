const express = require('express');
const groupController = require('../controllers/groupController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.post('/', groupController.createGroup);
router.get('/', groupController.getGroups);
router.get('/:id', groupController.getGroupById);
router.patch('/:id/status', groupController.updateGroupStatus);

router.post('/:id/invitations', groupController.inviteMember);
router.post('/:id/contributions', groupController.addGroupContribution);

router.get('/:id/permissions', groupController.getGroupPermissions);
router.post('/:id/permissions', groupController.upsertGroupPermission);

router.post('/:id/spending', groupController.createSpendingRequest);
router.get('/:id/spending', groupController.getGroupSpendingRequests);

router.get('/:id/settlement', groupController.getSettlementPreview);
router.post('/:id/settle', groupController.settleGroupTrip);

module.exports = router;
