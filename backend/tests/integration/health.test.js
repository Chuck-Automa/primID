const request = require('supertest');
const prisma = require('../../src/shared/db/prisma');
const app = require('../../src/app');

describe('GET /health', () => {
  const { NODE_ENV, TELEGRAM_SOCIAL_LISTENER } = process.env;
  beforeAll(() => {
    process.env.NODE_ENV = 'development';
    delete process.env.TELEGRAM_SOCIAL_LISTENER; // set on the listener service only
  });
  afterAll(() => {
    process.env.NODE_ENV = NODE_ENV;
    if (TELEGRAM_SOCIAL_LISTENER !== undefined) process.env.TELEGRAM_SOCIAL_LISTENER = TELEGRAM_SOCIAL_LISTENER;
    jest.restoreAllMocks();
  });

  test('telegram follows its heartbeat: on while fresh, off once stale', async () => {
    const lastSeenAt = new Date();
    prisma.listenerStatus.findMany = jest.fn().mockResolvedValue([{ provider: 'telegram', lastSeenAt }]);

    const fresh = await request(app).get('/health');
    expect(fresh.status).toBe(200);
    expect(fresh.body.listeners.telegram).toBe(true);

    jest.spyOn(Date, 'now').mockReturnValue(lastSeenAt.getTime() + 601_000);
    const stale = await request(app).get('/health');
    expect(stale.status).toBe(200);
    expect(stale.body.listeners.telegram).toBe(false);
  });
});
