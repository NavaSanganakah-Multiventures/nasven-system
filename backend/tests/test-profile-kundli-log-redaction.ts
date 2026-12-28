import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { handleProfileKundliError } from '../services/core-api/src/modules/astrology/profile-kundli.errors';

async function main(): Promise<void> {
  const app = new Hono();
  app.get('/failed', (c) => {
    const err = new Error('TOKEN=private-message');
    err.name = 'SECRET=private-name';
    return handleProfileKundliError(c, err, 'PROFILE_FAILED', 'Profile unavailable.');
  });
  app.get('/missing', (c) =>
    handleProfileKundliError(c, new Error('User not found'), 'PROFILE_FAILED', 'Profile unavailable.', true));

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  let failed: Response;
  let missing: Response;
  try {
    failed = await app.request('/failed');
    missing = await app.request('/missing');
  } finally {
    console.error = originalError;
  }

  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), {
    success: false,
    error: { code: 'PROFILE_FAILED', message: 'Profile unavailable.' },
  });
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    success: false,
    error: { code: 'PROFILE_FAILED', message: 'User not found' },
  });
  assert.equal(logs.length, 1);
  assert(logs[0].includes('operation_failure'));
  assert(!logs[0].includes('private'), 'log must not include exception name or message');
  console.log('Profile/Kundli error log redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
