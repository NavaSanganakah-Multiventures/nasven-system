import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { handleProfileKundliError } from '../services/core-api/src/modules/astrology/profile-kundli.errors';
import { reportInternalError } from '../services/core-api/src/modules/astrology/report-response.error';

async function main(): Promise<void> {
  const app = new Hono();
  app.get('/failed', (c) => {
    const err = new Error('TOKEN=private-message');
    err.name = 'SECRET=private-name';
    return handleProfileKundliError(c, err, 'PROFILE_FAILED', 'Profile unavailable.');
  });
  app.get('/missing', (c) =>
    handleProfileKundliError(c, new Error('User not found'), 'PROFILE_FAILED', 'Profile unavailable.', true));
  app.get('/report', (c) => {
    const err = new Error('TOKEN=private-message');
    err.name = 'SECRET=private-name';
    return reportInternalError(c, err, 'REPORT_FAILED', 'Report unavailable.');
  });

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  let failed: Response;
  let missing: Response;
  let report: Response;
  try {
    failed = await app.request('/failed');
    missing = await app.request('/missing');
    report = await app.request('/report');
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
  assert.equal(report.status, 500);
  assert.deepEqual(await report.json(), {
    success: false,
    error: { code: 'REPORT_FAILED', message: 'Report unavailable.' },
  });
  assert.equal(logs.length, 2);
  assert(logs.every((line) => line.includes('operation_failure')));
  assert(!logs.some((line) => line.includes('private')), 'logs must not include exception names or messages');
  console.log('Astrology error log redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
