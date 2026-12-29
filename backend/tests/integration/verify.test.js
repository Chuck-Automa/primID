const request = require('supertest');
const app = require('../../src/app');
const prisma = require('../../src/shared/db/prisma');
const { generateAccessToken } = require('../../src/shared/utils/jwt.util');

const PHONE = '+15555550102';
const TEST_GOOGLE_CLIENT_ID = 'test-google-client-id';

let _originalFetch;
beforeEach(() => { _originalFetch = global.fetch; });

function makeUser(overrides = {}) {
  return {
    id: 'uid-verify-test',
    phoneNumber: `enc::${PHONE}`,
    phoneNumberHmac: `hmac::${PHONE}`,
    zkPassportVerified: false,
    zkEmailVerified: false,
    pohVerified: false,
    ecointerVerified: false,
    oauthVerifiedAt: null,
    phoneVerified: false,
    currentTier: null,
    ...overrides,
  };
}

afterEach(() => {
  delete process.env.NODE_ENV;
  delete process.env.STAGING_PHONE_WHITELIST;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.FEATURE_PHONE_VERIFICATION_LIVE;
  delete process.env.PHONE_LISTENER_PROVIDER;
  delete process.env.ANDROID_HEARTBEAT_STALE_AFTER_S;
  global.fetch = _originalFetch;
});

// Mocks authenticate's tombstone check (findUnique for gdprErasedAt).
function mockAuthTombstone() {
  prisma.user.findUnique.mockResolvedValueOnce({ gdprErasedAt: null });
}

// Signs a test access token through the production util (sub, current_tier claims).
async function makeAuthToken(userId = 'uid-verify-test', tier = 3) {
  return generateAccessToken(userId, tier);
}

describe('POST /api/verify/phone/initiate', () => {
  test('200 — existing user receives challengeId, listenerNumber, and code', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(makeUser());
    prisma.challenge.create.mockResolvedValueOnce({ id: 'challenge-1' });

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: PHONE });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.challengeId).toBe('challenge-1');
    expect(res.body.listenerNumber).toBeDefined();
    expect(res.body.code).toMatch(/^[A-Za-z0-9]{8}$/);
  });

  test('200 — new user is created automatically and challenge issued', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.create.mockResolvedValueOnce(makeUser());
    prisma.challenge.create.mockResolvedValueOnce({ id: 'challenge-2' });

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: PHONE });

    expect(res.status).toBe(200);
    expect(res.body.challengeId).toBe('challenge-2');
    expect(res.body.code).toMatch(/^[A-Za-z0-9]{8}$/);
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
  });

  test('403 DEMO_RESTRICTED — non-whitelisted number in development', async () => {
    process.env.NODE_ENV               = 'development';
    process.env.STAGING_PHONE_WHITELIST = '+12025550101';

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: PHONE });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('DEMO_RESTRICTED');
  });

  test('200 — whitelisted number in development receives code (auto-resolve queued)', async () => {
    const WHITELISTED = '+12025550101';
    process.env.NODE_ENV                = 'development';
    process.env.STAGING_PHONE_WHITELIST = WHITELISTED;

    prisma.user.findUnique.mockResolvedValueOnce(makeUser({ phoneNumber: `enc::${WHITELISTED}` }));
    prisma.challenge.create.mockResolvedValueOnce({ id: 'challenge-staging' });

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: WHITELISTED });

    expect(res.status).toBe(200);
    expect(res.body.challengeId).toBe('challenge-staging');
    expect(res.body.code).toMatch(/^[A-Za-z0-9]{8}$/);
  });

  test('200 — flag on, fresh heartbeat routes live, no maintenanceNotice', async () => {
    const LIVE_NUMBER = '+12025559999';
    process.env.NODE_ENV                     = 'development';
    process.env.STAGING_PHONE_WHITELIST      = '+12025550101';
    process.env.FEATURE_PHONE_VERIFICATION_LIVE = 'true';
    process.env.PHONE_LISTENER_PROVIDER      = 'android';
    process.env.ANDROID_HEARTBEAT_STALE_AFTER_S = '600';

    prisma.listenerStatus.findUnique.mockResolvedValueOnce({
      provider: 'android', lastSeenAt: new Date(), deviceId: 'd1',
    });
    prisma.user.findUnique.mockResolvedValueOnce(makeUser({ phoneNumber: `enc::${LIVE_NUMBER}` }));
    prisma.challenge.create.mockResolvedValueOnce({ id: 'challenge-live' });

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: LIVE_NUMBER });

    expect(res.status).toBe(200);
    expect(res.body.challengeId).toBe('challenge-live');
    expect(res.body.maintenanceNotice).toBeUndefined();
  });

  // NOTE: no integration test for "flag on, stale heartbeat, NODE_ENV=production"
  // (the branch that returns 503 PHONE_VERIFICATION_UNAVAILABLE) — see the comment
  // above that branch in verify.controller.js. isOnStagingWhitelist() returns true
  // unconditionally when NODE_ENV !== 'development' (see otp.util.test.js's own
  // "returns true for any number outside development (unset/production)" contract
  // test), so branches 2/3 of /initiate are only reachable when NODE_ENV=development
  // — there is currently no real request that reaches the production sub-branch
  // end-to-end.

  test('200 — flag on, stale heartbeat, non-production degrades to stub-fallback with maintenanceNotice', async () => {
    const LIVE_NUMBER = '+12025559997';
    process.env.NODE_ENV                     = 'development';
    process.env.STAGING_PHONE_WHITELIST      = '+12025550101';
    process.env.FEATURE_PHONE_VERIFICATION_LIVE = 'true';
    process.env.PHONE_LISTENER_PROVIDER      = 'android';
    process.env.ANDROID_HEARTBEAT_STALE_AFTER_S = '600';
    process.env.PHONE_MAINTENANCE_NOTICE     = 'test-fixture-maintenance-notice';

    const staleTimestamp = new Date(Date.now() - 700_000); // > 600s ago
    prisma.listenerStatus.findUnique.mockResolvedValueOnce({
      provider: 'android', lastSeenAt: staleTimestamp, deviceId: 'd1',
    });
    prisma.user.findUnique.mockResolvedValueOnce(makeUser({ phoneNumber: `enc::${LIVE_NUMBER}` }));
    prisma.challenge.create.mockResolvedValueOnce({ id: 'challenge-fallback' });

    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: LIVE_NUMBER });

    expect(res.status).toBe(200);
    expect(res.body.challengeId).toBe('challenge-fallback');
    expect(res.body.maintenanceNotice).toBe(process.env.PHONE_MAINTENANCE_NOTICE);

    delete process.env.PHONE_MAINTENANCE_NOTICE;
  });

  test('400 — missing phoneNumber', async () => {
    const res = await request(app).post('/api/verify/phone/initiate').send({});
    expect(res.status).toBe(400);
  });

  test('400 — phone number without + prefix', async () => {
    const res = await request(app)
      .post('/api/verify/phone/initiate')
      .send({ phoneNumber: '5555550102' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/verify/phone/status/:challengeId', () => {
  test('200 {verified:false} — challenge exists but user has not texted yet', async () => {
    prisma.challenge.findFirst.mockResolvedValueOnce({
      id: 'ch-pending', userId: 'uid-verify-test', usedAt: null,
    });

    const res = await request(app).get('/api/verify/phone/status/ch-pending');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.verified).toBe(false);
  });

  test('200 {verified:true} — confirmed challenge roots a Tier 3 session capped at 24 hours', async () => {
    const verifiedUser = makeUser({ phoneVerified: true, phoneVerifiedAt: new Date() });

    prisma.challenge.findFirst.mockResolvedValueOnce({
      id: 'ch-done', userId: verifiedUser.id, usedAt: new Date(), phoneNumberHmac: `hmac::${PHONE}`,
    });
    prisma.user.findUnique.mockResolvedValueOnce(verifiedUser);
    prisma.user.update.mockResolvedValueOnce({ ...verifiedUser, phoneVerified: true });
    prisma.user.findUniqueOrThrow.mockResolvedValueOnce({ ...verifiedUser, phoneVerified: true });
    prisma.user.update.mockResolvedValueOnce({ ...verifiedUser, currentTier: 3 });

    const res = await request(app).get('/api/verify/phone/status/ch-done');

    expect(res.status).toBe(200);
    expect(res.body.verified).toBe(true);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.currentTier).toBe(3);
    expect(res.headers['set-cookie'][0]).toMatch(/^primid_rt=/);
    const { data } = prisma.refreshToken.create.mock.calls[0][0];
    expect(data.chainExpiresAt.getTime() - Date.now()).toBeGreaterThan(24 * 3600e3 - 5000);
    expect(data.chainExpiresAt.getTime() - Date.now()).toBeLessThanOrEqual(24 * 3600e3);
    expect(data.expiresAt).toEqual(data.chainExpiresAt);
  });

  test('404 — challenge not found or expired', async () => {
    prisma.challenge.findFirst.mockResolvedValueOnce(null);

    const res = await request(app).get('/api/verify/phone/status/nonexistent');

    expect(res.status).toBe(404);
  });
});

describe('adding a phone while signed in', () => {
  const oauthUser = (o = {}) => makeUser({
    id: 'uid-oauth', phoneNumber: null, phoneNumberHmac: null, oauthVerifiedAt: new Date(), ...o,
  });
  const usedChallenge = { id: 'ch-link', userId: 'uid-oauth', usedAt: new Date(), phoneNumberHmac: `hmac::${PHONE}` };

  beforeEach(() => { prisma.$transaction.mockImplementation((arg) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))); });
  afterEach(() => { prisma.$transaction.mockReset().mockResolvedValue([]); });

  test('the challenge belongs to the signed-in user, not the number', async () => {
    mockAuthTombstone();
    prisma.user.findUnique.mockResolvedValueOnce(oauthUser()).mockResolvedValueOnce(makeUser({ id: 'uid-placeholder' }));
    prisma.challenge.create.mockResolvedValueOnce({ id: 'ch-link' });
    const res = await request(app).post('/api/verify/phone/initiate')
      .set('Authorization', `Bearer ${await makeAuthToken('uid-oauth')}`).send({ phoneNumber: PHONE });
    expect(res.status).toBe(200);
    expect(prisma.challenge.create.mock.calls[0][0].data.userId).toBe('uid-oauth');
  });

  test('401 — a stale token is rejected, not treated as signed out', async () => {
    const res = await request(app).post('/api/verify/phone/initiate')
      .set('Authorization', 'Bearer not.a.jwt').send({ phoneNumber: PHONE });
    expect(res.status).toBe(401);
    expect(prisma.challenge.create).not.toHaveBeenCalled();
  });

  test('409 PHONE_ALREADY_SET — a verified number cannot be swapped', async () => {
    mockAuthTombstone();
    prisma.user.findUnique.mockResolvedValueOnce(oauthUser({ phoneVerified: true, phoneNumberHmac: 'hmac::+15555550199' }));
    const res = await request(app).post('/api/verify/phone/initiate')
      .set('Authorization', `Bearer ${await makeAuthToken('uid-oauth')}`).send({ phoneNumber: PHONE });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PHONE_ALREADY_SET');
  });

  test('confirming moves the number from the placeholder to the signed-in user', async () => {
    const linked = oauthUser({ phoneVerified: true, phoneNumberHmac: `hmac::${PHONE}` });
    prisma.challenge.findFirst.mockResolvedValueOnce(usedChallenge);
    prisma.user.findUnique.mockResolvedValueOnce(oauthUser()).mockResolvedValueOnce(makeUser({ id: 'uid-placeholder' }));
    prisma.user.updateMany.mockResolvedValueOnce({ count: 1 });
    prisma.user.update.mockResolvedValueOnce(linked).mockResolvedValueOnce({ ...linked, currentTier: 2 });
    prisma.user.findUniqueOrThrow.mockResolvedValueOnce(linked);
    const res = await request(app).get('/api/verify/phone/status/ch-link');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 'uid-oauth', currentTier: 2 });
    expect(prisma.user.updateMany.mock.calls[0][0].where.id).toBe('uid-placeholder');
    expect(prisma.user.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'uid-oauth' }, data: { phoneNumber: `enc::${PHONE}`, phoneVerified: true },
    });
  });

  test('409 PHONE_ALREADY_LINKED — the number is verified on another account', async () => {
    prisma.challenge.findFirst.mockResolvedValueOnce(usedChallenge);
    prisma.user.findUnique.mockResolvedValueOnce(oauthUser())
      .mockResolvedValueOnce(makeUser({ id: 'uid-other', phoneVerified: true }));
    const res = await request(app).get('/api/verify/phone/status/ch-link');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('PHONE_ALREADY_LINKED');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe('POST /api/verify/oauth — authenticated upgrade path', () => {
  test('200 — authenticated user links Google, upgrades to Tier 2, receives accessToken and refresh cookie', async () => {
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ sub: 'google-sub-xyz', aud: TEST_GOOGLE_CLIENT_ID }),
    });

    const user = makeUser({ id: 'uid-verify-test', oauthVerifiedAt: new Date() });
    mockAuthTombstone();
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.update.mockResolvedValueOnce(user);
    prisma.user.findUniqueOrThrow.mockResolvedValueOnce(user);
    prisma.user.update.mockResolvedValueOnce({ ...user, currentTier: 2 });
    prisma.refreshToken.create.mockResolvedValueOnce({ id: 'rt-1' });

    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'google', token: 'valid-google-id-token' });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.currentTier).toBe(2);
    // Refresh cookie must be set
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies.some(c => c.startsWith('primid_rt='))).toBe(true);
  });

  test('200 — authenticated user links Apple stub (no APPLE_CLIENT_ID)', async () => {
    const user = makeUser({ id: 'uid-verify-test', oauthVerifiedAt: new Date() });
    mockAuthTombstone();
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.update.mockResolvedValueOnce(user);
    prisma.user.findUniqueOrThrow.mockResolvedValueOnce(user);
    prisma.user.update.mockResolvedValueOnce({ ...user, currentTier: 2 });
    prisma.refreshToken.create.mockResolvedValueOnce({ id: 'rt-1' });

    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'apple', token: 'apple_test_token' });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });

  test('409 — OAuth identity already linked to a different account', async () => {
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ sub: 'google-sub-conflict', aud: TEST_GOOGLE_CLIENT_ID }),
    });

    mockAuthTombstone();
    prisma.user.findUnique.mockResolvedValueOnce(makeUser({ id: 'uid-other-user' }));

    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken('uid-verify-test')}`)
      .send({ provider: 'google', token: 'valid-google-id-token' });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already linked/i);
  });

  test('401 — invalid Google token', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: 'invalid_token' }),
    });

    mockAuthTombstone();
    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'google', token: 'bad-token' });

    expect(res.status).toBe(401);
  });

  test('503 — Apple returns 503 when APPLE_CLIENT_ID is unset in production', async () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    mockAuthTombstone();
    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'apple', token: 'any-apple-token' });

    process.env.NODE_ENV = original;
    expect(res.status).toBe(503);
  });

  test('400 — invalid provider', async () => {
    mockAuthTombstone();
    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'twitter', token: 'some-token' });
    expect(res.status).toBe(400);
  });

  test('400 — missing token', async () => {
    mockAuthTombstone();
    const res = await request(app)
      .post('/api/verify/oauth')
      .set('Authorization', `Bearer ${await makeAuthToken()}`)
      .send({ provider: 'google' });
    expect(res.status).toBe(400);
  });

  test('401 — unauthenticated request rejected', async () => {
    const res = await request(app)
      .post('/api/verify/oauth')
      .send({ provider: 'google', token: 'some-token' });
    expect(res.status).toBe(401);
  });
});

describe('Sprint 2 stub endpoints', () => {
  test('POST /api/verify/qv/zkpassport → 501', async () => {
    expect((await request(app).post('/api/verify/qv/zkpassport').send({})).status).toBe(501);
  });
  test('POST /api/verify/qv/zkemail → 501', async () => {
    expect((await request(app).post('/api/verify/qv/zkemail').send({})).status).toBe(501);
  });
  test('POST /api/verify/qv/poh → 501', async () => {
    expect((await request(app).post('/api/verify/qv/poh').send({})).status).toBe(501);
  });
  test('POST /api/verify/qv/ecointer → 501', async () => {
    expect((await request(app).post('/api/verify/qv/ecointer').send({})).status).toBe(501);
  });
});
