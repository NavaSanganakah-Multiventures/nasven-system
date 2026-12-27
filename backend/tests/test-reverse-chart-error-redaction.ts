import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { ChartController, ReverseController } from '../services/core-api/src/modules/astrology/reverse-chart.controller';

async function main(): Promise<void> {
  const app = new Hono();
  app.post('/reverse', ReverseController.calculate);
  app.post('/chart/svg', ChartController.svg);

  for (const [path, code, message] of [
    ['/reverse', 'REVERSE_SEARCH_FAILED', 'Invalid reverse search input.'],
    ['/chart/svg', 'CHART_GENERATION_FAILED', 'Invalid chart input.'],
  ]) {
    const response = await app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 400, path);
    assert.deepEqual(await response.json(), {
      success: false,
      error: { code, message },
    });
  }

  console.log('Reverse and chart error redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
