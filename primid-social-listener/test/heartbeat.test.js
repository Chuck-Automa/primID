'use strict';

const { test, mock } = require('node:test');
const assert = require('node:assert/strict');

const upsert = mock.fn(async () => {});
const prismaPath = require.resolve('../../backend/src/shared/db/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: { listenerStatus: { upsert } } };
const { startProcessHeartbeat } = require('../services/heartbeat.service');

test('writes at once, repeats inside the 600s window, and survives a failed write', async () => {
  mock.timers.enable({ apis: ['setInterval'] });
  const log = mock.method(console, 'log', () => {});
  upsert.mock.mockImplementationOnce(async () => { throw new Error('db down'); });

  await startProcessHeartbeat('telegram');
  assert.equal(upsert.mock.callCount(), 1);
  assert.match(log.mock.calls[0].arguments[0], /telegram write failed: db down/);

  mock.timers.tick(599_000);
  assert.ok(upsert.mock.callCount() >= 2);
  assert.deepEqual(upsert.mock.calls.at(-1).arguments[0].where, { provider: 'telegram' });
  mock.timers.reset();
});
