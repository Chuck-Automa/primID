// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 PrimID Foundation
const net = require('net');

// Cloudflare edge ranges, from https://www.cloudflare.com/ips-v4 and /ips-v6 (2026-12-29).
// If these go stale, clients behind a new range share one rate-limit bucket per edge address.
const CLOUDFLARE_RANGES = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];

// Express `trust proxy` value. Render sits behind Cloudflare, so X-Forwarded-For carries more
// than one proxy hop. Express walks the header from the right and takes the first address not
// listed here as req.ip, so the result doesn't depend on the hop count, and entries a client
// adds itself (always further left) are ignored.
const TRUSTED_PROXIES = ['loopback', 'linklocal', 'uniquelocal', ...CLOUDFLARE_RANGES];

// Rate-limit key for a client. One IPv6 customer usually controls a whole /64, so v6 clients
// are keyed on that prefix; keying on the full address would let them rotate past any limit.
function clientIpKey(req) {
  const ip = req.ip || '';
  if (!net.isIPv6(ip)) return ip;
  if (ip.toLowerCase().startsWith('::ffff:') && net.isIPv4(ip.slice(7))) return ip.slice(7);
  const [head, tail] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined
    ? left
    : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

module.exports = { TRUSTED_PROXIES, clientIpKey };
