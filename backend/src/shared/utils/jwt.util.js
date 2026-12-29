// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const crypto = require('crypto');
const { SignJWT, jwtVerify } = require('../../../vendor/jose');
const { getJwtSecretKey } = require('../config/jwtSecret');

// Single allowed algorithm. jwtVerify rejects any other alg, including "none".
const ALG = 'HS256';

// Access-token lifetime. Tier 3 = 24h, all other tiers = 15m. This preserves the
// pre-jose behavior exactly (decision D3). PROMPT_tier_session_policy.md moves every
// tier to 15m and rewrites this comment.
async function generateAccessToken(userId, tier) {
  const expiresIn = tier === 3 ? '24h' : '15m';
  return new SignJWT({ current_tier: tier })
    .setProtectedHeader({ alg: ALG, typ: 'JWT' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecretKey());
}

async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, getJwtSecretKey(), { algorithms: [ALG] });
  return payload;
}

// Returns a 80-char hex opaque string — never stored; only its SHA-256 hash is persisted.
function generateRefreshToken() {
  return crypto.randomBytes(40).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

module.exports = { generateAccessToken, verifyAccessToken, generateRefreshToken, hashToken };
