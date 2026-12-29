const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const { validateRequest } = require('../auth/auth.validator');
const {
  createAttestation,
  listAttestations,
  getAttestation,
  giveConsent,
  revokeAttestation,
} = require('./attestations.controller');
const { authenticate } = require('../../shared/middleware/authenticate');
const { requireTier } = require('../../shared/middleware/requireTier');
const { rateLimitAttestations } = require('../../shared/middleware/rateLimitAttestations');
const { clientIpKey } = require('../../shared/middleware/clientIp');

const router = express.Router();

// Per-IP, and ahead of authenticate: authenticate itself does a DB lookup on every request.
// Separate from rateLimitAttestations, which enforces the per-user issuance caps.
const attestationsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: clientIpKey,
});

const VALID_PLATFORMS = [
  'facebook', 'x', 'signal', 'telegram', 'linkedin', 'instagram',
  'farcaster', 'nostr', 'bluesky', 'github', 'bitchat',
];

router.post(
  '/',
  attestationsLimiter,
  authenticate,
  requireTier(2),
  rateLimitAttestations,
  [
    // Accept either subjectUserId (UUID) OR platform + handle — not both, not neither.
    body().custom((body) => {
      const hasDirect = !!body.subjectUserId;
      const hasHandleLookup = !!(body.platform && body.handle);
      if (!hasDirect && !hasHandleLookup) {
        throw new Error('Provide either subjectUserId or both platform and handle.');
      }
      if (hasDirect && hasHandleLookup) {
        throw new Error('Provide subjectUserId or platform+handle, not both.');
      }
      return true;
    }),
    body('subjectUserId')
      .if((value, { req }) => !!req.body.subjectUserId)
      .isUUID().withMessage('subjectUserId must be a valid UUID'),
    body('platform')
      .if((value, { req }) => !!req.body.platform)
      .isIn(VALID_PLATFORMS).withMessage(`platform must be one of: ${VALID_PLATFORMS.join(', ')}`),
    body('handle')
      .if((value, { req }) => !!req.body.handle)
      .notEmpty().withMessage('handle is required when using platform lookup'),
    body('attestationType').notEmpty().withMessage('attestationType is required'),
  ],
  validateRequest,
  createAttestation
);

router.get('/', attestationsLimiter, authenticate, listAttestations);
router.get('/:id', attestationsLimiter, authenticate, getAttestation);
router.patch('/:id/consent', attestationsLimiter, authenticate, giveConsent);
router.post('/:id/revoke', attestationsLimiter, authenticate, revokeAttestation);

module.exports = router;
