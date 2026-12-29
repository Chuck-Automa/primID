const express = require('express');
const rateLimit = require('express-rate-limit');
const { getMe, updateMe, deleteMe } = require('./user.controller');
const { authenticate } = require('../../shared/middleware/authenticate');
const { clientIpKey } = require('../../shared/middleware/clientIp');

const router = express.Router();

// Per-IP, and ahead of authenticate: authenticate itself does a DB lookup on every request.
const userLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

router.get('/me', userLimiter, authenticate, getMe);
router.patch('/me', userLimiter, authenticate, updateMe);
router.delete('/me', userLimiter, authenticate, deleteMe);

module.exports = router;
