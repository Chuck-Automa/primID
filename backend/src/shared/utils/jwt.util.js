// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const crypto = require('crypto');
const { SignJWT, jwtVerify } = require('../../../vendor/jose');

// Single allowed algorithm. jwtVerify rejects any other alg, including "none".
const ALG = 'HS256';

// Presence check only, same as before. The 32-byte minimum is added by
// PROMPT_jwt_secret_min_length.md.
function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not set');
  return new TextEncoder().encode(secret);
}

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
    .sign(secretKey());
}

async function verifyAccessToken(token) {
  const { payload } = await jwtVerify(token, secretKey(), { algorithms: [ALG] });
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
