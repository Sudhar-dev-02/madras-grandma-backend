const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { loginLimiter } = require('../middleware/rateLimiter');

router.get('/me', authController.getMe);
router.post('/login', loginLimiter, authController.login);
router.post('/register', authController.register);
router.post('/google', authController.google);
router.post('/logout', authController.logout);

module.exports = router;

