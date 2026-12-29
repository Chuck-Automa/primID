const request = require('supertest');
const app = require('../../src/app');

const ID = '00000000-0000-4000-8000-000000000000';
let n = 0;

// Each case uses its own client address, so limits don't leak between cases.
async function exhaust(method, path, limit, body) {
  n += 1;
  const ip = `198.51.100.${n}`;
  const send = (addr) => {
    const r = request(app)[method](path).set('X-Forwarded-For', `${addr}, 172.70.1.1`);
    return body ? r.send(body()) : r;
  };
  for (let i = 0; i < limit; i += 1) {
    expect((await send(ip)).status).not.toBe(429);
  }
  expect((await send(ip)).status).toBe(429);
  expect((await send(`203.0.113.${n}`)).status).not.toBe(429);
}

// Requests carry no token (401) or invalid input (400): the limiter must run before both.
test.each([
  ['get', '/api/public/lookup/not-a-platform/x', 30],
  ['get', '/api/public/attestations/not-a-platform/x', 30],
  ['get', '/api/public/suggestions/not-a-platform', 60],
  ['get', '/api/user/me', 120],
  ['patch', '/api/user/me', 120],
  ['delete', '/api/user/me', 120],
  ['get', '/api/social-accounts', 120],
  ['post', '/api/social-accounts', 120],
  ['patch', `/api/social-accounts/${ID}/remove`, 120],
  ['post', `/api/social-accounts/${ID}/verify/initiate`, 120],
  ['get', '/api/attestations', 120],
  ['post', '/api/attestations', 120],
  ['get', `/api/attestations/${ID}`, 120],
  ['patch', `/api/attestations/${ID}/consent`, 120],
  ['post', `/api/attestations/${ID}/revoke`, 120],
  ['get', `/api/verify/phone/status/${ID}`, 60],
  ['post', '/api/verify/oauth', 20],
  ['post', `/api/verify/social/${ID}/crawl`, 30],
])('%s %s allows %i requests per client, then 429', (method, path, limit) => exhaust(method, path, limit));

test('phone initiate limits one client that cycles through numbers', async () => {
  let i = 0;
  await exhaust('post', '/api/verify/phone/initiate', 30, () => ({ phoneNumber: `no-plus-${i += 1}` }));
});
