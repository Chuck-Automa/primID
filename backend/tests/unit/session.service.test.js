const prisma = require('../../src/shared/db/prisma');
const { issueSession } = require('../../src/shared/services/session.service');

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const near = (date, ms) => Math.abs(date.getTime() - Date.now() - ms) < 5000;
const fakeRes = () => ({ cookie: jest.fn() });

describe('issueSession', () => {
  test.each([
    [0, 30 * DAY, 90 * DAY],
    [1, 30 * DAY, 90 * DAY],
    [2, 30 * DAY, 90 * DAY],
    [3, 24 * HOUR, 24 * HOUR],
  ])('tier %i gets the right windows and cookie', async (tier, idle, cap) => {
    const res = fakeRes();
    const accessToken = await issueSession(res, { id: 'u1', currentTier: tier });
    expect(accessToken.split('.')).toHaveLength(3);

    const { data } = prisma.refreshToken.create.mock.calls[0][0];
    expect(near(data.expiresAt, idle)).toBe(true);
    expect(near(data.chainExpiresAt, cap)).toBe(true);

    const [name, raw, options] = res.cookie.mock.calls[0];
    expect(name).toBe('primid_rt');
    expect(data.tokenHash).not.toBe(raw);
    expect(options).toMatchObject({ httpOnly: true, sameSite: 'None', path: '/api/auth' });
    expect(Math.abs(options.maxAge - idle)).toBeLessThan(5000);
  });

  test("revokes the user's active refresh tokens", async () => {
    await issueSession(fakeRes(), { id: 'u1', currentTier: 2 });
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'u1', revokedAt: null },
      data:  { revokedAt: expect.any(Date) },
    });
  });

  test('refuses a Ghost', async () => {
    const res = fakeRes();
    await expect(issueSession(res, { id: 'u1', currentTier: null })).rejects.toThrow('unverified');
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
  });
});
