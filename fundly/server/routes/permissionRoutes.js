const express = require('express');
const permissionController = require('../controllers/permissionController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.put('/:id', permissionController.updatePermission);
router.delete('/:id', permissionController.revokePermission);

module.exports = router;
