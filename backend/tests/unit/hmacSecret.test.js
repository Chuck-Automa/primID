const { getHmacSecret, MIN_HMAC_SECRET_BYTES } = require('../../src/shared/config/hmacSecret');

describe('getHmacSecret', () => {
  let saved;
  beforeEach(() => { saved = process.env.HMAC_SECRET; });
  afterEach(() => { process.env.HMAC_SECRET = saved; });

  test('minimum is 32 bytes', () => {
    expect(MIN_HMAC_SECRET_BYTES).toBe(32);
  });

  test('throws when unset', () => {
    delete process.env.HMAC_SECRET;
    expect(() => getHmacSecret()).toThrow('HMAC_SECRET not set');
  });

  test('throws for 31 ASCII bytes', () => {
    process.env.HMAC_SECRET = 'a'.repeat(31);
    expect(() => getHmacSecret()).toThrow('at least 32 bytes');
  });

  test('returns a 32-byte secret unchanged', () => {
    process.env.HMAC_SECRET = 'a'.repeat(32);
    expect(getHmacSecret()).toBe('a'.repeat(32));
  });

  test('counts bytes, not characters: 16 two-byte characters pass', () => {
    process.env.HMAC_SECRET = 'é'.repeat(16);
    expect(getHmacSecret()).toBe('é'.repeat(16));
  });

  test('throws for 15 two-byte characters (30 bytes)', () => {
    process.env.HMAC_SECRET = 'é'.repeat(15);
    expect(() => getHmacSecret()).toThrow('at least 32 bytes');
  });

  test('error message never contains the secret', () => {
    const secret = 'zq7-distinctive-secret-value-31';
    expect(Buffer.byteLength(secret)).toBe(31);
    process.env.HMAC_SECRET = secret;
    let error;
    try { getHmacSecret(); } catch (err) { error = err; }
    expect(error).toBeDefined();
    expect(error.message).toContain('at least 32 bytes');
    expect(error.message).not.toContain(secret);
  });
});
