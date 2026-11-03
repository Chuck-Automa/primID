// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const { authenticate } = require('../../src/shared/middleware/authenticate');
const prisma = require('../../src/shared/db/prisma');

// HS256, signed with the JWT_SECRET in tests/setup.js; expired 2026-01-01T00:15:00Z.
const EXPIRED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJsZWdhY3ktdXNlci1pZCIsImN1cnJlbnRfdGllciI6MiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjE3NjcyMjY1MDB9.mASCicPySvK9L947ggreIDNXwGn_qcnN1sBN4Zb9QnY';

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('authenticate middleware', () => {
  test('expired token returns 401 with code TOKEN_EXPIRED', async () => {
    const req = { headers: { authorization: `Bearer ${EXPIRED}` } };
    const res = mockRes();
    const next = jest.fn();

    await authenticate(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      code: 'TOKEN_EXPIRED',
      message: 'Access token expired.',
    });
    expect(next).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
});
