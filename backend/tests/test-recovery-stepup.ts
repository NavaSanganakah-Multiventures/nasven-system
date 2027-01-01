/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Integration Test: Recovery + Step-Up (fresh session)
 *
 * Covers:
 *  - a normal session cannot change the password (REAUTH_REQUIRED)
 *  - wrong password cannot re-authenticate
 *  - correct password unlocks the step-up window and the change succeeds
 *  - after the change only the current session survives
 *  - a reset revokes every session and alerts the owner exactly once
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { checkRetiredDrainContract, checkRetiredDrainPostgres, checkDispatcherRecovery } from './test-retired-outbox-drain';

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

async function login(email: string, password: string) {
  const res = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const json = await res.json().catch(() => null);
  return { res, json, accessToken: json?.data?.tokens?.accessToken as string | undefined, refreshToken: json?.data?.tokens?.refreshToken as string | undefined };
}

async function refresh(refreshToken: string) {
  return app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
}

async function run() {
  // Same disposable PostgreSQL CI job: verify crash/retry safety before auth recovery.
  await checkRetiredDrainContract();
  await checkRetiredDrainPostgres();
  await checkDispatcherRecovery();
  console.log('\n===== RUNNING RECOVERY + STEP-UP SUITE =====\n');
  const stamp = Date.now();
  const email = `stepup.user.${stamp}@nasven.com`;
  const password = 'StepUpPassword@2026';
  const newPassword = 'NewStepUpPassword@2026';

  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Step Up User', email, password, orgName: `StepUp Org ${stamp}` }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201, 'Registration succeeds', `status ${regRes.status}`);

  const verifyRes = await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  assert(verifyRes.status === 200, 'Email verification succeeds', `status ${verifyRes.status}`);

  const first = await login(email, password);
  assert(first.res.status === 200 && Boolean(first.accessToken), 'Login succeeds');
  const second = await login(email, password);
  assert(second.res.status === 200, 'Second device login succeeds');

  // 1. A session that has not re-authenticated cannot change the password.
  const blocked = await app.request('/api/v1/auth/security/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${first.accessToken}` },
    body: JSON.stringify({ currentPassword: password, newPassword }),
  });
  const blockedJson = await blocked.json().catch(() => null);
  assert(blocked.status === 401 && blockedJson?.error?.code === 'REAUTH_REQUIRED', 'Stale session is blocked from password change', `status ${blocked.status}`);

  // 2. Wrong password cannot unlock step-up.
  const wrong = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${first.accessToken}` },
    body: JSON.stringify({ password: 'WrongPassword@2026' }),
  });
  assert(wrong.status === 401, 'Wrong re-auth password is rejected', `status ${wrong.status}`);

  // 3. Correct password does.
  const reauth = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${first.accessToken}` },
    body: JSON.stringify({ password }),
  });
  assert(reauth.status === 200, 'Re-authentication with correct password succeeds', `status ${reauth.status}`);

  // 4. Now the change succeeds and the other device is revoked.
  const changed = await app.request('/api/v1/auth/security/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${first.accessToken}` },
    body: JSON.stringify({ currentPassword: password, newPassword }),
  });
  assert(changed.status === 200, 'Password change succeeds after re-auth', `status ${changed.status}`);
  const changedJson = await changed.json().catch(() => null);
  const rotatedRefresh = changedJson?.data?.refreshToken as string | undefined;
  assert(Boolean(rotatedRefresh), 'Password change returns the rotated refresh credential');
  assert(
    rotatedRefresh ? (await refresh(rotatedRefresh)).status === 200 : false,
    'Current session survives the password change with the rotated credential'
  );
  assert((await refresh(first.refreshToken!)).status === 401, 'Pre-change refresh copy is revoked by the rotation');
  assert((await refresh(second.refreshToken!)).status === 401, 'Other device session is revoked by the change');

  // 5. Reset revokes everything and marks the owner alert as sent exactly once.
  const third = await login(email, newPassword);
  assert(third.res.status === 200, 'Login with the new password succeeds');

  const forgot = await app.request('/api/v1/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const forgotJson = await forgot.json();
  const resetOtp = forgotJson.data?.devOtp;
  assert(forgot.status === 200 && Boolean(resetOtp), 'Forgot-password issues a reset code');

  const reset = await app.request('/api/v1/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: resetOtp, newPassword: password }),
  });
  assert(reset.status === 200, 'Password reset succeeds', `status ${reset.status}`);
  assert((await refresh(third.refreshToken!)).status === 401, 'Reset revokes the active session');

  const alertRow = await db.query(
    'SELECT password_reset_alert_sent_for FROM users WHERE email = $1',
    [email]
  );
  const markerAfterFirst = alertRow.rows[0]?.password_reset_alert_sent_for;
  assert(Boolean(markerAfterFirst), 'Reset alert marker recorded after the first reset');

  const auditRow = await db.query(
    `SELECT COUNT(*)::int AS count FROM security_audit_logs
     WHERE email = $1 AND event_type = 'PASSWORD_RESET_ALL_DEVICES'`,
    [email]
  );
  assert(auditRow.rows[0]?.count >= 1, 'Reset-all-devices audit event recorded');

  // 6. The old password is gone after the reset.
  const oldLogin = await login(email, newPassword);
  assert(oldLogin.res.status !== 200, 'Pre-reset password no longer works');

  // 7. A second reset inside the alert window does not claim a second slot.
  const relogin = await login(email, password);
  assert(relogin.res.status === 200, 'Login after reset succeeds for the dedupe check');
  const forgot2 = await app.request('/api/v1/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const forgot2Json = await forgot2.json();
  const reset2 = await app.request('/api/v1/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: forgot2Json.data?.devOtp, newPassword }),
  });
  assert(reset2.status === 200, 'Second reset inside the window succeeds');
  assert((await refresh(relogin.refreshToken!)).status === 401, 'Second reset revokes the new session too');
  const auditAfter = await db.query(
    `SELECT COUNT(*)::int AS count FROM security_audit_logs
     WHERE email = $1 AND event_type = 'PASSWORD_RESET_ALL_DEVICES'`,
    [email]
  );
  assert(auditAfter.rows[0]?.count === 2, 'Each reset records its own audit event');
  const markerAfterSecond = (await db.query(
    'SELECT password_reset_alert_sent_for FROM users WHERE email = $1',
    [email]
  )).rows[0]?.password_reset_alert_sent_for;
  assert(
    String(markerAfterSecond) === String(markerAfterFirst),
    'Second reset inside the window does not claim a new alert slot'
  );

  // 8. OTP proof: wrong code rejected; a live 2FA OTP unlocks step-up.
  const otpLogin = await login(email, newPassword);
  assert(otpLogin.res.status === 200 && Boolean(otpLogin.accessToken), 'Login for OTP re-auth checks succeeds');

  const wrongOtp = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ otp: '000000' }),
  });
  assert(wrongOtp.status === 401, 'Wrong OTP cannot re-authenticate');

  // Step-up gate: a merely logged-in session cannot toggle 2FA.
  const toggleBlocked = await app.request('/api/v1/auth/security/toggle-2fa', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ enable: true, currentPassword: newPassword }),
  });
  const toggleBlockedJson = await toggleBlocked.json().catch(() => null);
  assert(
    toggleBlocked.status === 401 && toggleBlockedJson?.error?.code === 'REAUTH_REQUIRED',
    'Toggle-2FA is blocked without step-up re-authentication',
    `status ${toggleBlocked.status}`
  );

  const toggleReauth = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ password: newPassword }),
  });
  assert(toggleReauth.status === 200, 'Password re-authentication unlocks the 2FA toggle');

  const twoSteps = await app.request('/api/v1/auth/security/toggle-2fa', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ enable: true, currentPassword: newPassword }),
  });
  assert(twoSteps.status === 200, '2FA can be enabled for the OTP test', `status ${twoSteps.status}`);

  const challenged = await login(email, newPassword);
  assert(challenged.json?.data?.requiresTwoFactor === true, 'Login challenges for 2FA');
  // The initial challenge response carries devOtp in non-production; resend
  // deliberately never returns the code and enforces a 45s cooldown.
  const loginOtp = challenged.json?.data?.devOtp;
  assert(Boolean(loginOtp), 'Login challenge returns a dev OTP for the test');

  const otpReauth = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ otp: loginOtp }),
  });
  const otpReauthJson = await otpReauth.json().catch(() => null);
  assert(otpReauth.status === 200, 'Live OTP re-authenticates the session', `status ${otpReauth.status}: ${JSON.stringify(otpReauthJson)}`);

  const replay = await app.request('/api/v1/auth/security/reauthenticate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${otpLogin.accessToken}` },
    body: JSON.stringify({ otp: loginOtp }),
  });
  assert(replay.status === 401, 'Consumed OTP cannot be replayed');

  console.log('\n================================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('[FATAL TEST ERROR]:', err);
  process.exit(1);
});
