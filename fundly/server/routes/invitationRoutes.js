const express = require('express');
const invitationController = require('../controllers/invitationController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', invitationController.getMyInvitations);
router.post('/:id/respond', invitationController.respondToInvitation);

module.exports = router;
