const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth.middleware');
const { signup, verifyOTP, login, resendOTP, getAccountDetails, updateEmail, changePassword, deleteAccount } = require('../controllers/auth.controller');

router.post('/signup', signup);
router.post('/verify-otp', verifyOTP);
router.post('/login', login);
router.post('/resend-otp', resendOTP);

// Account Settings Routes
router.get('/account', verifyToken, getAccountDetails);
router.put('/account/email', verifyToken, updateEmail);
router.put('/account/password', verifyToken, changePassword);
router.post('/account/delete', verifyToken, deleteAccount);

module.exports = router;