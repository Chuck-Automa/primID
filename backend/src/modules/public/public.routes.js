const express = require('express');
const rateLimit = require('express-rate-limit');
const { lookupHandle, suggestHandles, listPublicAttestations } = require('./public.controller');
const { clientIpKey } = require('../../shared/middleware/clientIp');

const router = express.Router();

// These routes need no login, so the limits are what slows bulk handle harvesting.
// Suggestions fire while the user types and get more headroom.
const suggestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

const lookupLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

// No authenticate middleware — these routes are fully public
router.get('/suggestions/:platform', suggestLimiter, suggestHandles);
router.get('/lookup/:platform/:handle', lookupLimiter, lookupHandle);
router.get('/attestations/:platform/:handle', lookupLimiter, listPublicAttestations);

module.exports = router;
