// jest.config.js maps '/utils/crypto.util' to a mock. The './' keeps this path from matching,
// so these tests run the real function and the vendored parser.
const { normalizePhone } = require('../../src/shared/utils/./crypto.util');

test.each([
  ['+12025550101', '+12025550101'],
  ['+1 (202) 555-0101', '+12025550101'],
  ['+44 20 7946 0958', '+442079460958'],
])('normalizes %s', (raw, expected) => {
  expect(normalizePhone(raw)).toBe(expected);
});

test.each([
  ['undefined', undefined],
  ['null', null],
  ['an empty string', ''],
  ['a number', 12025550101],
  ['an array', ['+12025550101']],
  ['an object with a huge length', { length: 1e9 }],
  ['an object with its own startsWith', { length: 5, startsWith: () => true }],
  ['a valid number padded past the length limit', `+1${' '.repeat(30)}2025550101`],
  ['a very long string', `+${'1'.repeat(1e6)}`],
  ['a number without a plus', '12025550101'],
])('rejects %s with INVALID_PHONE', (_name, raw) => {
  expect(() => normalizePhone(raw)).toThrow(/^INVALID_PHONE$/);
});
