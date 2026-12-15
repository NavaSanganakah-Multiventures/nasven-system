/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Device Sessions (logged-in devices + remote logout)
 *
 * Covers:
 *  - X-Device-Id / X-Client-Platform / X-Device-Name are stored on the session
 *  - the device list exposes them
 *  - signing in again on the same device replaces the previous session
 *  - revoking one device does not affect another
 *  - "log out everywhere" revokes every session
 *  - malformed or missing device headers never break sign-in
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';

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

const DEVICE_HEADERS = (deviceId: string, platform: string, name: string) => ({
  'Content-Type': 'application/json',
  'X-Device-Id': deviceId,
  'X-Client-Platform': platform,
  'X-Device-Name': name,
});

async function login(email: string, password: string, headers: Record<string, string>) {
  const res = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers,
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => null);
  return { res, json, accessToken: json?.data?.tokens?.accessToken, refreshToken: json?.data?.tokens?.refreshToken };
}

async function refresh(refreshToken: string) {
  const res = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  return res;
}

async function run() {
  console.log('\n===== RUNNING DEVICE SESSIONS SUITE =====\n');
  const stamp = Date.now();
  const email = `device.sessions.${stamp}@nasven.com`;
  const password = 'DeviceSession@2026';
  const deviceA = `dev-A-${stamp}`;
  const deviceB = `dev-B-${stamp}`;

  // 1. Register + verify
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Device Sessions User', email, password, orgName: `Device Org ${stamp}` }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201, 'Registration succeeds', `status ${regRes.status}`);

  const verifyRes = await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  assert(verifyRes.status === 200, 'Email verification succeeds', `status ${verifyRes.status}`);

  // 2. Login from device A
  const first = await login(email, password, DEVICE_HEADERS(deviceA, 'web', 'Test Browser'));
  assert(first.res.status === 200 && Boolean(first.accessToken), 'Login from device A succeeds');

  const rowA = await db.query(
    `SELECT id, device_id, device_name, platform FROM user_sessions WHERE user_id = $1 AND device_id = $2`,
    [regJson.data?.user?.id, deviceA]
  );
  assert(rowA.rows.length === 1, 'Device A session row exists');
  assert(rowA.rows[0]?.device_name === 'Test Browser', 'Device name stored');
  assert(rowA.rows[0]?.platform === 'web', 'Platform stored');
  const sessionAIdFirst = rowA.rows[0]?.id;

  // 3. Device list exposes device metadata
  const listRes = await app.request('/api/v1/auth/sessions', {
    method: 'GET',
    headers: { Authorization: `Bearer ${first.accessToken}` },
  });
  const listJson = await listRes.json();
  const listed = listJson.data?.sessions?.find((s: any) => s.id === sessionAIdFirst);
  assert(listRes.status === 200 && listJson.data?.total === 1, 'Device list returns one session');
  assert(listed?.deviceId === deviceA, 'Device list exposes deviceId');
  assert(listed?.platform === 'web', 'Device list exposes platform');
  assert(listed?.deviceSummary === 'Test Browser', 'Device summary prefers the supplied name');

  // 4. Same device signs in again: the previous row is replaced, old token dies
  const second = await login(email, password, DEVICE_HEADERS(deviceA, 'web', 'Test Browser'));
  assert(second.res.status === 200, 'Second login from device A succeeds');
  const countA = await db.query(
    `SELECT COUNT(*)::int AS count FROM user_sessions WHERE user_id = $1 AND device_id = $2`,
    [regJson.data?.user?.id, deviceA]
  );
  assert(countA.rows[0]?.count === 1, 'Same device keeps exactly one session row');
  assert((await refresh(first.refreshToken)).status === 401, 'Previous device A refresh token is invalidated');
  assert((await refresh(second.refreshToken)).status === 200, 'New device A refresh token works');

  // The upsert updates the existing row in place, so the id is preserved and
  // the old refresh hash is replaced.
  const rowAAfter = await db.query(
    `SELECT id FROM user_sessions WHERE user_id = $1 AND device_id = $2`,
    [regJson.data?.user?.id, deviceA]
  );
  const sessionAId = rowAAfter.rows[0]?.id;
  assert(Boolean(sessionAId) && sessionAId === sessionAIdFirst, 'Re-login updates the device A session in place');

  // 5. A second device creates its own session
  const phone = await login(email, password, DEVICE_HEADERS(deviceB, 'android', 'Test Phone'));
  assert(phone.res.status === 200, 'Login from device B succeeds');
  const listTwo = await (await app.request('/api/v1/auth/sessions', {
    method: 'GET',
    headers: { Authorization: `Bearer ${phone.accessToken}` },
  })).json();
  assert(listTwo.data?.total === 2, 'Two devices are listed');

  // 6. Revoke device A only
  const revokeA = await app.request(`/api/v1/auth/sessions/${sessionAId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${phone.accessToken}` },
  });
  assert(revokeA.status === 200, 'Revoking device A succeeds');
  assert((await refresh(second.refreshToken)).status === 401, 'Revoked device A token stops working');
  assert((await refresh(phone.refreshToken)).status === 200, 'Device B is unaffected by the revoke');

  // 7. Log out everywhere
  const revokeAll = await app.request('/api/v1/auth/sessions/revoke-all', {
    method: 'POST',
    headers: { Authorization: `Bearer ${phone.accessToken}` },
  });
  const revokeAllJson = await revokeAll.json();
  assert(revokeAll.status === 200, 'Revoke-all succeeds');
  assert(revokeAllJson.data?.revokedCount >= 1, 'Revoke-all reports revoked sessions');
  assert((await refresh(phone.refreshToken)).status === 401, 'Revoke-all invalidates the current device too');

  // 8. Bad or missing device headers never break sign-in
  const malformed = await login(email, password, { 'Content-Type': 'application/json', 'X-Device-Id': 'x' });
  assert(malformed.res.status === 200, 'Malformed device id does not block login');
  const noDevice = await login(email, password, { 'Content-Type': 'application/json' });
  assert(noDevice.res.status === 200, 'Missing device headers do not block login');
  const nullDevices = await db.query(
    `SELECT COUNT(*)::int AS count FROM user_sessions WHERE user_id = $1 AND device_id IS NULL`,
    [regJson.data?.user?.id]
  );
  assert(nullDevices.rows[0]?.count >= 2, 'Invalid/missing device ids are stored as NULL');

  console.log('\n================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
