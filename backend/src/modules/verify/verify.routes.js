const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const { validateRequest } = require('../auth/auth.validator');
const { authenticate, authenticateIfPresent } = require('../../shared/middleware/authenticate');
const {
  initiatePhone,
  getPhoneStatus,
  verifyOAuth,
  zkPassportStub,
  zkEmailStub,
  pohStub,
  ecointerStub,
} = require('./verify.controller');
const { crawlSocialAccount } = require('./category-b/crawl.controller');
const { clientIpKey } = require('../../shared/middleware/clientIp');

const router = express.Router();

// The per-number limit below is keyed on a value the caller chooses, so it can't stop one
// client from cycling through numbers. This one can.
const initiateIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

// The client polls every 3 seconds while a challenge is pending.
const phoneStatusLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

const oauthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

// Per-IP, and ahead of authenticate: authenticate itself does a DB lookup on every request.
const crawlIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

const initiateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  // Runs before validation, so phoneNumber can be any JSON value here.
  keyGenerator: (req) => {
    const { phoneNumber } = req.body;
    return typeof phoneNumber === 'string' && phoneNumber ? phoneNumber : clientIpKey(req);
  },
});

// Inverted phone challenge — pre-check that phoneNumber starts with '+'; full validation in normalizePhone().
router.post(
  '/phone/initiate',
  initiateIpLimiter,
  initiateLimiter,
  [
    body('phoneNumber')
      .isString()
      .withMessage('Please enter a valid phone number.')
      .bail()
      .matches(/^\+/)
      .withMessage('Please enter a valid phone number.'),
  ],
  validateRequest,
  authenticateIfPresent, // signed in: links the phone to this account
  initiatePhone
);

router.get('/phone/status/:challengeId', phoneStatusLimiter, getPhoneStatus);

// OAuth — authenticate required; this is an upgrade path for existing users only
router.post(
  '/oauth',
  oauthLimiter,
  authenticate,
  [
    body('provider').isIn(['google', 'apple']).withMessage('provider must be "google" or "apple"'),
    body('token').notEmpty().withMessage('token is required'),
  ],
  validateRequest,
  verifyOAuth
);

// Category B (post-and-crawl) — narrowest-scope rate limit, one crawl per
// click is the expected cadence; this just guards against a stuck/looping frontend.
const crawlLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 6,
  message: { success: false, message: 'Too many verification attempts. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${req.userId}:${req.params.socialAccountId}`,
});
router.post('/social/:socialAccountId/crawl', crawlIpLimiter, authenticate, crawlLimiter, crawlSocialAccount);

// Sprint 2 stubs — QV endpoints namespaced under /qv/
router.post('/qv/zkpassport', zkPassportStub);
router.post('/qv/zkemail', zkEmailStub);
router.post('/qv/poh', pohStub);
router.post('/qv/ecointer', ecointerStub);

module.exports = router;
