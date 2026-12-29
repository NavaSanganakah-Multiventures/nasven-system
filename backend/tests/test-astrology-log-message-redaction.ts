import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { handleAstrologerError } from '../services/core-api/src/modules/astrology/astrologers.errors';
import { handleConsultError } from '../services/core-api/src/modules/astrology/consultations.errors';

async function main(): Promise<void> {
  const app = new Hono();
  app.get('/astrologer', (c) =>
    handleAstrologerError(c, new Error('TOKEN=private-value'), 'ASTROLOGER_FAILED'));
  app.get('/consult', (c) =>
    handleConsultError(c, new Error('TOKEN=private-value'), 'CONSULT_FAILED'));

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  let astrologer: Response;
  let consult: Response;
  try {
    astrologer = await app.request('/astrologer');
    consult = await app.request('/consult');
  } finally {
    console.error = originalError;
  }

  assert.equal(astrologer.status, 500);
  assert.deepEqual(await astrologer.json(), {
    success: false,
    error: { code: 'ASTROLOGER_FAILED', message: 'Astrologer operation failed. Please try again.' },
  });
  assert.equal(consult.status, 500);
  assert.deepEqual(await consult.json(), {
    success: false,
    error: { code: 'CONSULT_FAILED', message: 'Consultation operation failed. Please try again.' },
  });
  assert.equal(logs.length, 2);
  assert(logs.every((line) => line.includes('unexpected_error')));
  assert(!logs.some((line) => line.includes('private-value')),
    'server logs must not include exception messages');
  console.log('Astrology error message log redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
