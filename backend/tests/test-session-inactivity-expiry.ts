/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Configurable Session Expiry & Sliding Window
 *
 * Uses the production defaults (30-day inactivity, 180-day absolute ceiling)
 * with simulated timestamps, so the suite is fast and tests the real policy.
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { parseDurationMs, sessionPolicy } from '../services/core-api/src/core/security/session-policy';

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
  console.log('\n===== RUNNING CONFIGURABLE SESSION EXPIRY SUITE =====\n');

  // Policy guards (review follow-up): a unitless or absurd TTL must never mean
  // near-instant logout, and the ceiling must cover idle and refresh windows.
  assert(parseDurationMs('90', 1234) === 1234, 'unitless duration falls back instead of parsing as milliseconds');
  assert(parseDurationMs('15m', 0) === 15 * 60_000, 'explicit duration unit parses');
  assert(parseDurationMs('999999999999d', 777) === 777, 'out-of-range duration falls back');
  assert(sessionPolicy.absoluteMs >= sessionPolicy.idleMs, 'absolute ceiling covers the inactivity window');
  assert(sessionPolicy.absoluteMs >= sessionPolicy.refreshMs, 'absolute ceiling covers the refresh window');
  const stamp = Date.now();
  const email = `inactivity.user.${stamp}@nasven.com`;
  const password = 'SecurePassword@2026';

  // 1. Register User
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Inactivity Test User',
      email,
      password,
      orgName: `Inactivity Org ${stamp}`,
    }),
  });
  assert(regRes.status === 201, 'Registration succeeds with 201');
  const regJson = await regRes.json();
  assert(
    regJson.data?.requiresEmailVerification === true,
    'Registration requires email verification'
  );

  const verifyRes = await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  assert(verifyRes.status === 200, 'Email verification succeeds (200)');

  const loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await loginRes.json();
  assert(loginRes.status === 200 && loginJson.success, 'Login succeeds after verification (200)');
  const token = loginJson.data?.tokens?.accessToken;
  const refreshToken = loginJson.data?.tokens?.refreshToken;
  const expiresIn = loginJson.data?.tokens?.expiresIn;

  assert(Boolean(token), 'Access token received');
  assert(Boolean(refreshToken), 'Refresh token received');
  const accessTtl = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
  assert(expiresIn === accessTtl, `Access token reports configured expiry (${accessTtl})`);

  // 2. Immediate Authenticated Request
  const profRes = await app.request('/api/v1/auth/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert(profRes.status === 200, 'Authenticated request succeeds immediately (200)');
  const profJson = await profRes.json();
  assert(profJson.data?.email === email, 'Profile matches registered user email');

  // 3. Inspect Session Record in Database
  const sessionRes = await db.query(
    `SELECT id, last_active_at, expires_at FROM user_sessions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [regJson.data?.user?.id]
  );
  assert(sessionRes.rows.length === 1, 'Session record exists in user_sessions');
  const session = sessionRes.rows[0];
  assert(Boolean(session.last_active_at), 'last_active_at column populated');
  assert(Boolean(session.expires_at), 'expires_at column populated');

  // 4. Verify Active Session Listing contains lastActiveAt
  const listRes = await app.request('/api/v1/auth/sessions', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert(listRes.status === 200, 'List sessions returns 200');
  const listJson = await listRes.json();
  const currentSession = listJson.data?.sessions?.[0];
  assert(Boolean(currentSession?.lastActiveAt), 'Session record returns lastActiveAt field');

  // 5. Active Refresh within the inactivity window slides expiration
  const refRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  assert(refRes.status === 200, 'Refresh token succeeds within the inactivity window (200)');
  const refJson = await refRes.json();
  const newAccessToken = refJson.data?.accessToken;
  assert(Boolean(newAccessToken), 'New access token issued on refresh');
  assert(refJson.data?.expiresIn === accessTtl, 'New access token reports configured expiry');

  // 5b. Astrology requests are authenticated activity too. Before the shared
  // session guard, this middleware verified the JWT but never slid the session,
  // so someone actively calculating charts could still fall out of the window.
  await db.query(
    `UPDATE user_sessions
     SET last_active_at = CURRENT_TIMESTAMP - INTERVAL '1 hour 55 minutes'
     WHERE id = $1`,
    [session.id]
  );
  const astrologyMe = await app.request('/api/v1/astrology/profile', {
    method: 'GET',
    headers: { Authorization: `Bearer ${newAccessToken}` },
  });
  assert(astrologyMe.status === 200, 'Astrology authenticated request succeeds inside the inactivity window');
  const touched = await db.query(
    `SELECT last_active_at FROM user_sessions WHERE id = $1`,
    [session.id]
  );
  const touchedAgeMs = Date.now() - new Date(touched.rows[0].last_active_at).getTime();
  assert(touchedAgeMs < 5 * 60 * 1000, 'Astrology request slid last_active_at forward');

  // 6. Test Inactivity Expiration on HTTP Request (beyond the configured window)
  // `expires_at` stays in the future so the 401 can only come from the
  // inactivity check, not from an already-expired row.
  const idleCutoff = new Date(Date.now() - (sessionPolicy.idleDays + 1) * 24 * 60 * 60 * 1000);
  await db.query(
    `UPDATE user_sessions
     SET last_active_at = $2,
         expires_at = CURRENT_TIMESTAMP + INTERVAL '1 day'
     WHERE id = $1`,
    [session.id, idleCutoff]
  );

  const inactiveReq = await app.request('/api/v1/auth/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${newAccessToken}` },
  });
  assert(inactiveReq.status === 401, 'Request after the inactivity window returns 401');
  const inactiveJson = await inactiveReq.json();
  assert(
    inactiveJson.error?.code === 'SESSION_INACTIVE_EXPIRED',
    'Error code is SESSION_INACTIVE_EXPIRED'
  );

  // Verify session was auto-purged from user_sessions
  const purgedCheck = await db.query(`SELECT id FROM user_sessions WHERE id = $1`, [session.id]);
  assert(purgedCheck.rows.length === 0, 'Inactive session was removed from user_sessions');

  // 7. Test Inactivity Expiration on Refresh Attempt (beyond the window)
  // Create another session with expired inactivity
  const reloginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert(reloginRes.status === 200, 'Login succeeds with 200');
  const reloginJson = await reloginRes.json();
  const secondRefresh = reloginJson.data?.tokens?.refreshToken;

  // Age the second session beyond the inactivity window (expiry still future)
  await db.query(
    `UPDATE user_sessions
     SET last_active_at = $2,
         expires_at = CURRENT_TIMESTAMP + INTERVAL '1 day'
     WHERE user_id = $1`,
    [regJson.data?.user?.id, idleCutoff]
  );

  const staleRefRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: secondRefresh }),
  });
  assert(staleRefRes.status === 401, 'Refresh attempt after the inactivity window returns 401');
  const staleRefJson = await staleRefRes.json();
  assert(
    staleRefJson.error?.code === 'SESSION_INACTIVE_EXPIRED' ||
      staleRefJson.error?.code === 'REFRESH_FAILED',
    'Refresh fails indicating inactivity expiration'
  );

  // 8. Absolute ceiling: activity cannot keep a session alive forever.
  const absLogin = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const absJson = await absLogin.json();
  const absToken = absJson.data?.tokens?.accessToken;
  const absoluteDays = sessionPolicy.absoluteDays;
  const absoluteCreatedAt = new Date(Date.now() - (absoluteDays + 1) * 24 * 60 * 60 * 1000);
  await db.query(
    `UPDATE user_sessions
     SET created_at = $2,
         last_active_at = CURRENT_TIMESTAMP,
         expires_at = CURRENT_TIMESTAMP + INTERVAL '1 day'
     WHERE user_id = $1`,
    [regJson.data?.user?.id, absoluteCreatedAt]
  );
  const absoluteReq = await app.request('/api/v1/auth/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${absToken}` },
  });
  assert(absoluteReq.status === 401, 'Session past the absolute ceiling returns 401');
  const absoluteJson = await absoluteReq.json();
  assert(
    absoluteJson.error?.code === 'SESSION_ABSOLUTE_EXPIRED',
    'Error code is SESSION_ABSOLUTE_EXPIRED'
  );

  console.log('\n================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
