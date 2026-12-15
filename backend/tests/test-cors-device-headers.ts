/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: CORS preflight for device/context headers
 *
 * Regression guard for the account-site login outage: the web clients started
 * sending X-Device-Id / X-Client-Platform (device sessions, #586) while the
 * API's Access-Control-Allow-Headers did not list them, so browsers rejected
 * the preflight and login never reached the server — while the Flutter app
 * (no CORS) kept working.
 */

import { app } from '../services/core-api/src/index';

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

async function run() {
  console.log('\n===== RUNNING CORS DEVICE HEADERS SUITE =====\n');

  const preflight = await app.request('/api/v1/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://account.nasven.com',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-device-id,x-client-platform,x-device-name,x-nasven-source',
    },
  });
  assert(preflight.status === 204, 'Preflight with device headers returns 204', `status ${preflight.status}`);

  // Exact token membership: a substring match would also accept a near-miss
  // like "x-device-id-legacy", which browsers would still reject.
  const allowTokens = new Set(
    (preflight.headers.get('Access-Control-Allow-Headers') || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
  for (const header of ['x-device-id', 'x-client-platform', 'x-device-name', 'x-nasven-source', 'content-type']) {
    assert(allowTokens.has(header), `Allow-Headers includes ${header}`, [...allowTokens].join(', '));
  }
  assert(
    preflight.headers.get('Access-Control-Allow-Origin') === 'https://account.nasven.com',
    'Preflight reflects the account origin'
  );
  assert(
    preflight.headers.get('Access-Control-Allow-Credentials') === 'true',
    'Preflight allows credentials'
  );

  // Unlisted origins stay blocked.
  const blocked = await app.request('/api/v1/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://evil.example.com',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-device-id',
    },
  });
  assert(blocked.status === 403, 'Unlisted origin preflight is still forbidden', `status ${blocked.status}`);

  console.log('\n================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
