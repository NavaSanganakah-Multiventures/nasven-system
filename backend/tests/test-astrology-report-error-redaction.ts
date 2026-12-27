import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { publicReportJobErrorMessage, reportInternalError } from '../services/core-api/src/modules/astrology/report-response.error';

async function main(): Promise<void> {
  const app = new Hono();
  app.get('/generate', (c) =>
    reportInternalError(c, new Error('DATABASE_URL=private'), 'DEEP_REPORT_CALCULATION_FAILED', 'Unable to generate deep report.')
  );
  app.get('/status', (c) =>
    reportInternalError(c, new Error('worker secret=private'), 'STATUS_CHECK_FAILED', 'Unable to check report status.')
  );

  const logs: string[] = [];
  const originalError = console.error;
  console.error = (...args: unknown[]) => { logs.push(args.map(String).join(' ')); };
  try {
    for (const [path, code, message] of [
      ['/generate', 'DEEP_REPORT_CALCULATION_FAILED', 'Unable to generate deep report.'],
      ['/status', 'STATUS_CHECK_FAILED', 'Unable to check report status.'],
    ]) {
      const response = await app.request(path);
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { success: false, error: { code, message } });
    }
  } finally {
    console.error = originalError;
  }
  assert.equal(logs.length, 2);
  assert(logs.every((line) => JSON.parse(line).status === 500));
  assert(!logs.join('\n').includes('private'), 'logs must not expose exception details');
  assert.equal(publicReportJobErrorMessage('FAILED'), 'Report generation failed. Please retry.');
  assert.equal(publicReportJobErrorMessage('PENDING'), null);
  assert.equal(publicReportJobErrorMessage('COMPLETED'), null);
  console.log('Astrology report error redaction: 5 passed, 0 failed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
