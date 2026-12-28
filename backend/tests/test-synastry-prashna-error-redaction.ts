import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { MatchmakingController } from '../services/core-api/src/modules/astrology/matchmaking-weather.controller';
import { SadesatiVarshphalController } from '../services/core-api/src/modules/astrology/sadesati-varshphal.controller';

async function main(): Promise<void> {
  const app = new Hono();
  app.post('/synastry', MatchmakingController.synastry);
  app.post('/prashna', SadesatiVarshphalController.prashna);

  const requests = [
    {
      path: '/synastry',
      body: {
        boyProfile: { dateIST: '01/01/2024, 10:00 AM', lat: 999, lon: 77 },
        girlProfile: { dateIST: '01/01/2024, 10:00 AM', lat: 28, lon: 77 },
      },
      code: 'SYNASTRY_CALCULATION_FAILED',
      message: 'Synastry calculation failed.',
    },
    {
      path: '/prashna',
      body: { year: 2024, month: 1, day: 1, latitude: 999 },
      code: 'PRASHNA_CALCULATION_FAILED',
      message: 'Prashna calculation failed.',
    },
  ];

  for (const { path, body, code, message } of requests) {
    const response = await app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 500, path);
    assert.deepEqual(await response.json(), {
      success: false,
      error: { code, message },
    });
  }

  console.log('Synastry and Prashna error redaction: passed');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
