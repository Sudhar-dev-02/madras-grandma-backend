const express = require('express');
const router = express.Router();
const uploadController = require('../controllers/uploadController');
const { requireAuth, allowRoles } = require('../middleware/auth');

router.post(
  '/',
  requireAuth,
  allowRoles('Super Admin'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
  uploadController.uploadImage
);

module.exports = router;

