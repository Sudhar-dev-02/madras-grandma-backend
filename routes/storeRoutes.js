const express = require('express');
const router = express.Router();
const storeController = require('../controllers/storeController');
const { requireAuth } = require('../middleware/auth');

router.get('/', storeController.getStore);
router.post('/', requireAuth, storeController.handleStoreAction);

module.exports = router;

