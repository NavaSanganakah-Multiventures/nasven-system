import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { handleProfileKundliError } from '../services/core-api/src/modules/astrology/profile-kundli.errors';

async function main(): Promise<void> {
  const app = new Hono();
  app.get('/profile-missing', (c) =>
    handleProfileKundliError(c, new Error('User not found'), 'PROFILE_FAILED', 'Unable to load profile.', true)
  );
  app.get('/profile-db', (c) =>
    handleProfileKundliError(c, new Error('relation users_secret_table missing'), 'PROFILE_FAILED', 'Unable to load profile.', true)
  );
  app.get('/kundli-db', (c) =>
    handleProfileKundliError(c, new Error('password=private'), 'KUNDLI_LIST_FAILED', 'Unable to list kundlis.')
  );

  const missing = await app.request('/profile-missing');
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    success: false,
    error: { code: 'PROFILE_FAILED', message: 'User not found' },
  });

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  try {
    for (const [path, code, message] of [
      ['/profile-db', 'PROFILE_FAILED', 'Unable to load profile.'],
      ['/kundli-db', 'KUNDLI_LIST_FAILED', 'Unable to list kundlis.'],
    ]) {
      const response = await app.request(path);
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { success: false, error: { code, message } });
    }
  } finally {
    console.error = originalError;
  }
  assert.equal(logs.length, 2);
  assert(!logs.join('\n').includes('password=private'), 'logs must not reveal error secrets');
  assert(logs.every((line) => JSON.parse(line).status === 500), 'logs include HTTP status');
  console.log('Astrology profile/kundli error responses: 3 passed, 0 failed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
