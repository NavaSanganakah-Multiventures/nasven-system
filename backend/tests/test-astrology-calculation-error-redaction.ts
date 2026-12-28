import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { runCalculation, unexpectedCalculationFailure } from '../services/core-api/src/modules/astrology/controller-utils';

async function main(): Promise<void> {
  const app = new Hono();
  for (const status of [400, 404, 500]) {
    app.post(`/${status}`, (c) => runCalculation(c, {
      endpoint: `/test/${status}`,
      errorCode: 'CALCULATION_FAILED',
      errorStatus: status,
      compute: () => { throw new Error('DATABASE_URL=private'); },
    }));
  }
  app.get('/direct', (c) => {
    const error = new Error('TOKEN=private');
    error.name = 'SECRET_NAME=private';
    return unexpectedCalculationFailure(c, error, 'PRASHNA_CALCULATION_FAILED', 500);
  });

  const expected = new Map<number, string>([
    [400, 'Calculation failed. Check the input and try again.'],
    [404, 'No matching result found.'],
    [500, 'Calculation unavailable. Please try again.'],
  ]);
  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  try {
    for (const [status, message] of expected) {
      const response = await app.request(`/${status}`, { method: 'POST', body: '{}' });
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), {
        success: false,
        error: { code: 'CALCULATION_FAILED', message },
      });
    }
    const direct = await app.request('/direct');
    assert.equal(direct.status, 500);
    assert.deepEqual(await direct.json(), {
      success: false,
      error: { code: 'PRASHNA_CALCULATION_FAILED', message: 'Calculation unavailable. Please try again.' },
    });
  } finally {
    console.error = originalError;
  }
  assert.equal(logs.length, 4);
  assert.deepEqual(logs.map((line) => JSON.parse(line).status), [400, 404, 500, 500]);
  assert(!logs.join('\n').includes('private'), 'logs must not expose exception text');
  assert(logs.join('\n').includes('calculation_failure'), 'logs should retain a safe failure category');
  console.log('Astrology calculation exception redaction: 4 passed, 0 failed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
