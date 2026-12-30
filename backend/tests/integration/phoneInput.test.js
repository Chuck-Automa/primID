const request = require('supertest');
const app = require('../../src/app');
const prisma = require('../../src/shared/db/prisma');

const BAD_VALUES = [
  ['an object with a huge length', { length: 1e9 }],
  ['an object that cannot be turned into a string', { toString: 1, valueOf: 1 }],
  ['an array holding a valid number', ['+12025550101']],
  ['a number', 12025550101],
];

describe.each([
  ['/api/verify/phone/initiate', {}],
  ['/api/auth/register', { method: 'phone' }],
  ['/api/auth/login', { method: 'phone' }],
])('POST %s', (path, extra) => {
  test.each(BAD_VALUES)('400 when phoneNumber is %s', async (_name, phoneNumber) => {
    const res = await request(app).post(path).send({ ...extra, phoneNumber });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors[0]).toEqual({ field: 'phoneNumber', message: 'Please enter a valid phone number.' });
    expect(prisma.challenge.create).not.toHaveBeenCalled();
  });
});
