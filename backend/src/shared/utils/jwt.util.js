// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const crypto = require('crypto');
const { SignJWT, jwtVerify } = require('../../../vendor/jose');
const { getJwtSecretKey } = require('../config/jwtSecret');

// Single allowed algorithm. jwtVerify rejects any other alg, including "none".
const ALG = 'HS256';

const ACCESS_TOKEN_TTL = '15m'; // every tier (CLAUDE.md §5)

async function generateAccessToken(userId, tier) {
  return new SignJWT({ current_tier: tier })
    .setProtectedHeader({ alg: ALG, typ: 'JWT' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_TTL)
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
