import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { SankrantiController } from '../services/core-api/src/modules/astrology/sankranti-numerology.controller';

async function main(): Promise<void> {
  const app = new Hono();
  app.post('/sankranti', SankrantiController.calculate);

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  let response: Response;
  try {
    response = await app.request('/sankranti', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: 2024, rashiIndex: 12 }),
    });
  } finally {
    console.error = originalError;
  }

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    success: false,
    error: {
      code: 'SANKRANTI_SEARCH_FAILED',
      message: 'Calculation failed. Check the input and try again.',
    },
  });
  assert(!logs.some((line) => line.includes('rashiIndex must be')),
    'server log must not include the service exception');
  console.log('Sankranti error redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
