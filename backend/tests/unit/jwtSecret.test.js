const { getJwtSecretKey, MIN_JWT_SECRET_BYTES } = require('../../src/shared/config/jwtSecret');

describe('getJwtSecretKey', () => {
  let saved;
  beforeEach(() => { saved = process.env.JWT_SECRET; });
  afterEach(() => { process.env.JWT_SECRET = saved; });

  test('minimum is 32 bytes', () => {
    expect(MIN_JWT_SECRET_BYTES).toBe(32);
  });

  test('throws when unset', () => {
    delete process.env.JWT_SECRET;
    expect(() => getJwtSecretKey()).toThrow('JWT_SECRET not set');
  });

  test('throws for 31 ASCII bytes', () => {
    process.env.JWT_SECRET = 'a'.repeat(31);
    expect(() => getJwtSecretKey()).toThrow('at least 32 bytes');
  });

  test('accepts exactly 32 ASCII bytes', () => {
    process.env.JWT_SECRET = 'a'.repeat(32);
    const key = getJwtSecretKey();
    // Compared by name: Jest's sandbox realm has its own Uint8Array.
    expect(Object.prototype.toString.call(key)).toBe('[object Uint8Array]');
    expect(key).toHaveLength(32);
  });

  test('counts bytes, not characters: 16 two-byte characters pass', () => {
    process.env.JWT_SECRET = 'é'.repeat(16);
    expect(getJwtSecretKey()).toHaveLength(32);
  });

  test('throws for 15 two-byte characters (30 bytes)', () => {
    process.env.JWT_SECRET = 'é'.repeat(15);
    expect(() => getJwtSecretKey()).toThrow('at least 32 bytes');
  });

  test('error message never contains the secret', () => {
    const secret = 'zq7-distinctive-secret-value-31';
    expect(Buffer.byteLength(secret)).toBe(31);
    process.env.JWT_SECRET = secret;
    let error;
    try { getJwtSecretKey(); } catch (err) { error = err; }
    expect(error).toBeDefined();
    expect(error.message).toContain('at least 32 bytes');
    expect(error.message).not.toContain(secret);
  });
});
