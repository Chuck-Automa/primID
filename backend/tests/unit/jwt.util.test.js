const {
  generateAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
} = require('../../src/shared/utils/jwt.util');

const USER_ID = 'abc-123-user-id';

// Fixtures below were signed with the JWT_SECRET in tests/setup.js.
// Signed by the retired pre-jose JWT library (vendored 9.0.3); exp 2100-01-01.
const LEGACY_HS256 = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJsZWdhY3ktdXNlci1pZCIsImN1cnJlbnRfdGllciI6MiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjQxMDI0NDQ4MDB9.vASmU13DOaNksI4wxQuOxLew_Qu1zkQyZTxHTaySfS0';
// Same claims, HS512 with the same secret; must be rejected by the alg allowlist.
const HS512 = 'eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJsZWdhY3ktdXNlci1pZCIsImN1cnJlbnRfdGllciI6MiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjQxMDI0NDQ4MDB9.QYYKQz5eb_JVGg54gGkCGO5G4x_up9TWCdsTsu5kEJxK1nI6OPWn-TNUnhBRkSKJj9hfzN4oTckEI-5GrAKodQ';
// Expired 2026-01-01T00:15:00Z.
const EXPIRED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJsZWdhY3ktdXNlci1pZCIsImN1cnJlbnRfdGllciI6MiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjE3NjcyMjY1MDB9.mASCicPySvK9L947ggreIDNXwGn_qcnN1sBN4Zb9QnY';
// alg:none, claiming Tier 0.
const ALG_NONE = 'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJzdWIiOiJsZWdhY3ktdXNlci1pZCIsImN1cnJlbnRfdGllciI6MCwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjQxMDI0NDQ4MDB9.';

describe('generateAccessToken', () => {
  test('returns a three-part JWT string', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    expect(typeof token).toBe('string');
    expect(token.split('.').length).toBe(3);
  });

  test('embeds sub and current_tier in payload', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe(USER_ID);
    expect(payload.current_tier).toBe(2);
  });

  test('tier 3 token expires in ~24 hours', async () => {
    const token = await generateAccessToken(USER_ID, 3);
    const { exp, iat } = await verifyAccessToken(token);
    const ttl = exp - iat;
    expect(ttl).toBeGreaterThanOrEqual(86340);
    expect(ttl).toBeLessThanOrEqual(86460);
  });

  test('tier 2 token expires in ~15 minutes', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    const { exp, iat } = await verifyAccessToken(token);
    const ttl = exp - iat;
    expect(ttl).toBeGreaterThanOrEqual(840);  // 14m
    expect(ttl).toBeLessThanOrEqual(960);     // 16m
  });

  test('tier 0 token expires in ~15 minutes', async () => {
    const token = await generateAccessToken(USER_ID, 0);
    const { exp, iat } = await verifyAccessToken(token);
    const ttl = exp - iat;
    expect(ttl).toBeGreaterThanOrEqual(840);
    expect(ttl).toBeLessThanOrEqual(960);
  });

  test('null tier token expires in ~15 minutes (Ghost — should not normally occur)', async () => {
    const token = await generateAccessToken(USER_ID, null);
    const { exp, iat } = await verifyAccessToken(token);
    const ttl = exp - iat;
    expect(ttl).toBeGreaterThanOrEqual(840);
    expect(ttl).toBeLessThanOrEqual(960);
  });

  test('protected header is exactly { alg: HS256, typ: JWT }', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' });
  });
});

describe('verifyAccessToken', () => {
  test('returns decoded payload for a valid token', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe(USER_ID);
    expect(payload.current_tier).toBe(2);
  });

  test('throws for a tampered token', async () => {
    const token = await generateAccessToken(USER_ID, 2);
    const tampered = token.slice(0, -5) + 'XXXXX';
    await expect(verifyAccessToken(tampered)).rejects.toThrow();
  });

  test('throws for an empty string', async () => {
    await expect(verifyAccessToken('')).rejects.toThrow();
  });

  test('throws for a bogus string', async () => {
    await expect(verifyAccessToken('not.a.jwt')).rejects.toThrow();
  });

  test('verifies a token signed by the retired pre-jose JWT library', async () => {
    const payload = await verifyAccessToken(LEGACY_HS256);
    expect(payload.sub).toBe('legacy-user-id');
    expect(payload.current_tier).toBe(2);
  });

  test('rejects HS512 via the algorithm allowlist', async () => {
    await expect(verifyAccessToken(HS512)).rejects.toMatchObject({ code: 'ERR_JOSE_ALG_NOT_ALLOWED' });
  });

  test('rejects alg:none via the algorithm allowlist', async () => {
    await expect(verifyAccessToken(ALG_NONE)).rejects.toMatchObject({ code: 'ERR_JOSE_ALG_NOT_ALLOWED' });
  });

  test('rejects an expired token with ERR_JWT_EXPIRED', async () => {
    await expect(verifyAccessToken(EXPIRED)).rejects.toMatchObject({ code: 'ERR_JWT_EXPIRED' });
  });
});

describe('JWT_SECRET minimum length', () => {
  let saved;
  beforeEach(() => { saved = process.env.JWT_SECRET; });
  afterEach(() => { process.env.JWT_SECRET = saved; });

  test('sign and verify both reject a 31-byte secret', async () => {
    process.env.JWT_SECRET = 'a'.repeat(31);
    await expect(generateAccessToken(USER_ID, 2)).rejects.toThrow('at least 32 bytes');
    await expect(verifyAccessToken(LEGACY_HS256)).rejects.toThrow('at least 32 bytes');
  });
});

describe('generateRefreshToken', () => {
  test('returns an 80-character hex string', () => {
    const token = generateRefreshToken();
    expect(typeof token).toBe('string');
    expect(token).toHaveLength(80);
    expect(token).toMatch(/^[0-9a-f]+$/);
  });

  test('generates unique tokens', () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    expect(a).not.toBe(b);
  });
});

describe('hashToken', () => {
  test('returns a 64-character hex SHA-256 hash', () => {
    const hash = hashToken('some-token');
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]+$/);
  });

  test('is deterministic — same input produces same hash', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
  });

  test('different inputs produce different hashes', () => {
    expect(hashToken('abc')).not.toBe(hashToken('def'));
  });
});
