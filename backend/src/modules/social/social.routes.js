const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  listSocialAccounts,
  addSocialAccount,
  removeSocialAccount,
  initiateSocialVerification,
} = require('./social.controller');
const { authenticate } = require('../../shared/middleware/authenticate');
const { clientIpKey } = require('../../shared/middleware/clientIp');

const router = express.Router();

// Per-IP, and ahead of authenticate: authenticate itself does a DB lookup on every request.
// Leaves room for the verify panel, which polls GET / every few seconds.
const socialLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

// Narrowest-scope rate limit — prevents challenge-row spam, not a security-critical
// gate (mirrors the phone /initiate limiter in verify.routes.js).
const initiateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || req.ip,
});

router.get('/',          socialLimiter, authenticate, listSocialAccounts);
router.post('/',         socialLimiter, authenticate, addSocialAccount);
router.patch('/:id/remove', socialLimiter, authenticate, removeSocialAccount);
router.post('/:id/verify/initiate', socialLimiter, authenticate, initiateLimiter, initiateSocialVerification);

module.exports = router;
