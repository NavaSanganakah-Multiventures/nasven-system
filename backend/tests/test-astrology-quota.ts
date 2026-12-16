/**
 * Integration Test: Astrology Quota Attribution & Source Verification
 * Verifies that requests with Bearer JWT correctly count toward dashboard_calls / dashboard_limit,
 * and requests with x-api-key count toward api_calls / api_limit.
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

const DOB = {
  year: 1990,
  month: 1,
  day: 1,
  hour: 10,
  minute: 30,
  timezoneOffset: 5.5,
  latitude: 28.6139,
  longitude: 77.209,
};

async function run() {
  console.log('\n===== RUNNING ASTROLOGY QUOTA ATTRIBUTION TEST SUITE =====\n');
  const stamp = Date.now();
  const email = `quota.test.${stamp}@nasven.com`;
  const password = 'AstroPassword@123';

  // 1. Register test user
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Quota Tester', email, password }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'User registered successfully');

  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await loginRes.json();
  const token: string = loginJson.data?.tokens?.accessToken;

  const profileRes = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const profileJson = await profileRes.json();
  // Keys are digests at rest (migration 0064): profile masks them, so the
  // usable plaintext comes from the one-time regenerate response.
  // Regenerate is step-up gated: prove the fresh login alone is refused,
  // then re-authenticate and mint the key.
  const regenBlockedRes = await app.request('/api/v1/astrology/profile/api-key/regenerate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const regenBlockedJson = await regenBlockedRes.json().catch(() => null);
  assert(
    regenBlockedRes.status === 401 && regenBlockedJson?.error?.code === 'REAUTH_REQUIRED',
    'Regenerate without step-up → 401 REAUTH_REQUIRED'
  );
  const reauthRes = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ password }),
  });
  assert(reauthRes.status === 200, 'Re-authentication succeeds for regenerate');

  const regenRes = await app.request('/api/v1/astrology/profile/api-key/regenerate', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const regenJson = await regenRes.json();
  const apiKey: string = regenJson.data?.apiKey;
  assert(Boolean(token), 'Access token received');
  assert(profileJson.data?.user?.api_key === null, 'Profile never returns the plaintext API key');
  assert(
    regenRes.status === 200 && typeof apiKey === 'string' && apiKey.startsWith('ak_'),
    'API key revealed once via regenerate'
  );

  // 2. Fetch initial /profile state
  const me0Res = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const me0Json = await me0Res.json();
  assert(me0Res.status === 200 && me0Json.success, 'Initial /profile fetched');
  const initialDashboard = me0Json.data.usage.dashboard_calls;
  const initialApi = me0Json.data.usage.api_calls;
  console.log(`Initial usage -> dashboard_calls: ${initialDashboard}, api_calls: ${initialApi}`);

  // 3. Perform calculation with Bearer token (Dashboard session)
  const calc1Res = await app.request('/api/v1/astrology/astro', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-nasven-source': 'dashboard',
    },
    body: JSON.stringify(DOB),
  });
  const calc1Json = await calc1Res.json();
  assert(calc1Res.status === 200 && calc1Json.success, 'Bearer calc request succeeded');

  // Allow fire-and-forget async audit logging to complete
  await new Promise((r) => setTimeout(r, 100));

  // 4. Verify /profile: dashboard_calls incremented, api_calls unchanged
  const me1Res = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const me1Json = await me1Res.json();
  assert(
    me1Json.data.usage.dashboard_calls === initialDashboard + 1,
    `Dashboard calls incremented by 1 (was ${initialDashboard}, now ${me1Json.data.usage.dashboard_calls})`
  );
  assert(
    me1Json.data.usage.api_calls === initialApi,
    `API calls remained unchanged (was ${initialApi}, now ${me1Json.data.usage.api_calls})`
  );

  // 5. Perform calculation with x-api-key only (External API session)
  const calc2Res = await app.request('/api/v1/astrology/astro', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
    },
    body: JSON.stringify(DOB),
  });
  const calc2Json = await calc2Res.json();
  assert(calc2Res.status === 200 && calc2Json.success, 'API key calc request succeeded');

  await new Promise((r) => setTimeout(r, 100));

  // 6. Verify /profile: api_calls incremented, dashboard_calls unchanged
  const me2Res = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const me2Json = await me2Res.json();
  assert(
    me2Json.data.usage.api_calls === initialApi + 1,
    `API calls incremented by 1 (was ${initialApi}, now ${me2Json.data.usage.api_calls})`
  );
  assert(
    me2Json.data.usage.dashboard_calls === initialDashboard + 1,
    `Dashboard calls remained unchanged (is ${me2Json.data.usage.dashboard_calls})`
  );

  // 7. Perform calculation with BOTH Bearer token and x-api-key (Simulating dashboard client having both)
  const calc3Res = await app.request('/api/v1/astrology/astro', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-api-key': apiKey,
    },
    body: JSON.stringify(DOB),
  });
  const calc3Json = await calc3Res.json();
  assert(calc3Res.status === 200 && calc3Json.success, 'Dual auth calc request succeeded');

  await new Promise((r) => setTimeout(r, 100));

  // 8. Verify /profile: Bearer token takes precedence as dashboard call
  const me3Res = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  const me3Json = await me3Res.json();
  assert(
    me3Json.data.usage.dashboard_calls === initialDashboard + 2,
    `Dual auth attributed to dashboard calls (now ${me3Json.data.usage.dashboard_calls})`
  );
  assert(
    me3Json.data.usage.api_calls === initialApi + 1,
    `Dual auth did NOT consume API quota (remains ${me3Json.data.usage.api_calls})`
  );

  console.log(`\n===== RESULTS: ${passed} passed, ${failed} failed =====\n`);
  if (failed > 0) process.exit(1);
  process.exit(0);
}

run().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});

