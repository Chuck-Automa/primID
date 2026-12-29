const express = require('express');
const request = require('supertest');
const { TRUSTED_PROXIES, clientIpKey } = require('../../src/shared/middleware/clientIp');

const CF = '172.70.1.1'; // inside 172.64.0.0/13
const INTERNAL = '10.1.2.3';

function app() {
  const a = express();
  a.set('trust proxy', TRUSTED_PROXIES);
  a.get('/', (req, res) => res.send(clientIpKey(req)));
  return a;
}
const keyFor = async (xff) => (await request(app()).get('/').set('X-Forwarded-For', xff)).text;

describe('client identification behind proxies', () => {
  test.each([
    ['one hop', '198.51.100.7'],
    ['client, Cloudflare', `198.51.100.7, ${CF}`],
    ['client, Cloudflare, internal', `198.51.100.7, ${CF}, ${INTERNAL}`],
  ])('finds the client: %s', async (_name, xff) => {
    expect(await keyFor(xff)).toBe('198.51.100.7');
  });

  test('ignores entries the client forged', async () => {
    expect(await keyFor(`203.0.113.1, 198.51.100.7, ${CF}, ${INTERNAL}`)).toBe('198.51.100.7');
  });
});

describe('clientIpKey', () => {
  test('IPv6 addresses in one /64 share a key', () => {
    expect(clientIpKey({ ip: '2001:db8:1:2::1' })).toBe('2001:db8:1:2::/64');
    expect(clientIpKey({ ip: '2001:db8:1:2:aaaa:bbbb:cccc:dddd' })).toBe('2001:db8:1:2::/64');
    expect(clientIpKey({ ip: '2001:db8:1:3::1' })).not.toBe('2001:db8:1:2::/64');
  });
  test('expands :: inside the prefix', () => {
    expect(clientIpKey({ ip: '2001:db8::1' })).toBe('2001:db8:0:0::/64');
    expect(clientIpKey({ ip: '::1' })).toBe('0:0:0:0::/64');
  });
  test('unwraps IPv4-mapped addresses', () => {
    expect(clientIpKey({ ip: '::ffff:198.51.100.7' })).toBe('198.51.100.7');
  });
});
