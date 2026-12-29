// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation

// HMAC_SECRET keys every *_hmac lookup column. Phone numbers are guessable, so with a weak key a
// leaked database could be matched back to real numbers. Length is measured in UTF-8 bytes.
// Changing the secret on a database with users requires recomputing every *_hmac column.
const MIN_HMAC_SECRET_BYTES = 32;

function getHmacSecret() {
  const secret = process.env.HMAC_SECRET;
  if (!secret) throw new Error('HMAC_SECRET not set');
  if (Buffer.byteLength(secret, 'utf8') < MIN_HMAC_SECRET_BYTES) {
    throw new Error(`HMAC_SECRET must be at least ${MIN_HMAC_SECRET_BYTES} bytes (UTF-8)`);
  }
  return secret;
}

module.exports = { getHmacSecret, MIN_HMAC_SECRET_BYTES };
