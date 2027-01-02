/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Scheduler-Driven Internal Endpoints
 *
 * Verifies the Cloud Run bridge:
 * 1. `POST /api/v1/system/internal/cron/outbox-tick` rejects a missing `X-Internal-Secret`
 *    with 401 and a wrong one with 403.
 * 2. The same endpoint accepts the shared secret and returns a tick result.
 *
 * Runs without an external database: NODE_ENV=test activates the in-memory
 * mock store.
 */

import { app } from '../services/core-api/src/index';
import { env } from '../services/core-api/src/core/config/env';
import { checkModes } from './test-core-request-scheduler';
import { smokeCoreRequestBasedHttp } from './test-core-request-based-http';

const ENDPOINT = '/api/v1/system/internal/cron/outbox-tick';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} - ${detail || 'Assertion failed'}`);
    failed++;
  }
}

async function main() {
  const missing = await app.request(ENDPOINT, { method: 'POST' });
  assert(missing.status === 401, 'outbox-tick rejects a missing secret', `status ${missing.status}`);

  const wrong = await app.request(ENDPOINT, {
    method: 'POST',
    headers: { 'X-Internal-Secret': 'not-the-secret' },
  });
  assert(wrong.status === 403, 'outbox-tick rejects a wrong secret', `status ${wrong.status}`);

  const ok = await app.request(ENDPOINT, {
    method: 'POST',
    headers: { 'X-Internal-Secret': env.INTERNAL_WORKER_SECRET },
  });
  const body = (await ok.json()) as { success?: boolean; data?: { claimed?: number } };
  assert(ok.status === 200 && body.success === true, 'outbox-tick accepts the shared secret', `status ${ok.status}`);
  assert(
    typeof body.data?.claimed === 'number',
    'outbox-tick returns a tick result',
    JSON.stringify(body)
  );

  await checkModes();
  await smokeCoreRequestBasedHttp();

  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAIL] scheduler endpoint suite crashed', err);
  process.exit(1);
});
