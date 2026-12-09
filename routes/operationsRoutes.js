const express = require('express');
const router = express.Router();
const operationsController = require('../controllers/operationsController');
const { requireAuth, allowRoles } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', operationsController.getOperations);
router.post('/', allowRoles('Super Admin', 'HR', 'Staff'), operationsController.handleOperationAction);

module.exports = router;

