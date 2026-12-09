const express = require('express');
const router = express.Router();
const enquiryController = require('../controllers/enquiryController');
const { requireAuth, allowRoles } = require('../middleware/auth');
const { enquiryLimiter } = require('../middleware/rateLimiter');

router.get('/', requireAuth, allowRoles('Super Admin', 'HR', 'Staff'), enquiryController.getEnquiries);
router.post('/', requireAuth, enquiryLimiter, enquiryController.submitEnquiry);

module.exports = router;

