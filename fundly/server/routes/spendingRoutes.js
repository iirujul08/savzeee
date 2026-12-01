const express = require('express');
const spendingController = require('../controllers/spendingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', spendingController.getMySpendingRequests);
router.post('/:id/approve', spendingController.approveSpendingRequest);
router.post('/:id/reject', spendingController.rejectSpendingRequest);

module.exports = router;
