const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/auth');

router.post('/zoho/session', requireAuth, paymentController.createZohoSession);
router.post('/zoho/verify', requireAuth, paymentController.verifyZohoPayment);

module.exports = router;

