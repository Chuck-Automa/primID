const { spawn } = require('child_process');
const path = require('path');

const BACKEND_ROOT = path.join(__dirname, '../..');

test('server refuses to start with a 31-byte JWT_SECRET', async () => {
  const secret = 'zq7-distinctive-secret-value-31';
  expect(Buffer.byteLength(secret)).toBe(31);

  // Minimal explicit env: nothing is inherited from the test process.
  const child = spawn(process.execPath, ['server.js'], {
    cwd: BACKEND_ROOT,
    env: {
      JWT_SECRET: secret,
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    },
  });

  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => { stdout += chunk; });
  child.stderr.on('data', (chunk) => { stderr += chunk; });

  const timer = setTimeout(() => child.kill('SIGKILL'), 10000);
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  clearTimeout(timer);

  expect(code).toBe(1);
  expect(stderr).toContain('Refusing to start');
  expect(stderr).not.toContain(secret);
  expect(stdout).not.toContain(secret);
}, 15000);
