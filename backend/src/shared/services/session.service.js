// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const prisma = require('../db/prisma');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../utils/jwt.util');

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Refresh windows (CLAUDE.md §3, §5). `idle` restarts on every rotation; `cap` is fixed when
// the chain is rooted and is never extended.
const TIER3_WINDOWS = { idle: 24 * HOUR_MS, cap: 24 * HOUR_MS };
const DEFAULT_WINDOWS = { idle: 30 * DAY_MS, cap: 90 * DAY_MS };
const windowsFor = (tier) => (tier === 3 ? TIER3_WINDOWS : DEFAULT_WINDOWS);

const COOKIE_NAME = 'primid_rt';
const cookieAttributes = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV !== 'test',
  sameSite: 'None',
  path: '/api/auth',
});

function setRefreshCookie(res, rawToken, expiresAt) {
  res.cookie(COOKIE_NAME, rawToken, {
    ...cookieAttributes(),
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(COOKIE_NAME, cookieAttributes());
}

// The idle window can never outlast the chain's absolute cap.
function idleExpiry(tier, chainExpiresAt, now = Date.now()) {
  return new Date(Math.min(now + windowsFor(tier).idle, chainExpiresAt.getTime()));
}

/**
 * Root a new session. Call at every issuance event in CLAUDE.md §5, after computeAndSaveTier.
 * Revokes the user's active refresh tokens, starts a new chain whose cap comes from the
 * resolved tier, sets the cookie, and returns the access token for the response body.
 */
async function issueSession(res, user) {
  // Every issuance event completes a base method, so a Ghost here is a caller bug.
  if (user.currentTier === null || user.currentTier === undefined) {
    throw new Error('Cannot issue a session to an unverified user.');
  }

  const now = Date.now();
  const rawToken = generateRefreshToken();
  const chainExpiresAt = new Date(now + windowsFor(user.currentTier).cap);
  const expiresAt = idleExpiry(user.currentTier, chainExpiresAt, now);
  const accessToken = await generateAccessToken(user.id, user.currentTier);

  await prisma.$transaction([
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data:  { revokedAt: new Date(now) },
    }),
    prisma.refreshToken.create({
      data: { userId: user.id, tokenHash: hashToken(rawToken), expiresAt, chainExpiresAt },
    }),
  ]);

  setRefreshCookie(res, rawToken, expiresAt);
  return accessToken;
}

module.exports = { COOKIE_NAME, issueSession, idleExpiry, setRefreshCookie, clearRefreshCookie };
