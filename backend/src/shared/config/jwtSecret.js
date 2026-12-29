// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation

// JWT_SECRET is the HMAC-SHA256 key for every primID access token. jose does not
// enforce a minimum HMAC key length, so primID does (CLAUDE.md §7, decision D4).
// Length is measured in UTF-8 bytes, not characters.
const MIN_JWT_SECRET_BYTES = 32;

function getJwtSecretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET not set');
  const key = new TextEncoder().encode(secret);
  if (key.length < MIN_JWT_SECRET_BYTES) {
    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_BYTES} bytes (UTF-8)`);
  }
  return key;
}

module.exports = { getJwtSecretKey, MIN_JWT_SECRET_BYTES };
