/**
 * Integration Test: Complete AUTH endpoint audit (/api/v1/auth/*)
 * Runs against a live Core API (127.0.0.1:3000) with a real database.
 * Verifies success paths, response shapes, and security (401/403).
 */
export {};

const BASE = 'http://127.0.0.1:3000/api/v1';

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

async function req(
  path: string,
  options: { method?: string; token?: string; body?: any } = {}
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

async function runAuthSuite() {
  console.log('\n=========== AUTH ENDPOINT SUITE ===========\n');
  const stamp = Date.now();
  const email = `auth.audit.${stamp}@nasven.com`;
  const pass = 'AuditPass@12345';

  // 1. Student registration
  const reg = await req('/auth/student/register', {
    method: 'POST',
    body: { email, password: pass, fullName: 'ऑडिट साधक' },
  });
  assert(reg.status === 201 && reg.json.success, 'POST /auth/student/register → 201');
  const regVerify = await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: reg.json?.data?.devOtp },
  });
  assert(regVerify.status === 200, 'POST /auth/verify-email → 200 (registration)');

  // 2. Student login
  const login = await req('/auth/login', { method: 'POST', body: { email, password: pass } });
  const sToken = login.json?.data?.tokens?.accessToken;
  const sRefresh = login.json?.data?.tokens?.refreshToken;
  const sUserId = login.json?.data?.user?.id;
  assert(Boolean(sToken) && login.json?.data?.user?.role === 'STUDENT', 'POST /auth/login → tokens + STUDENT role');

  // 3. Me
  const me = await req('/auth/me', { token: sToken });
  assert(me.status === 200 && me.json.success && me.json.data, 'GET /auth/me → 200 with user');

  // 4. Refresh
  const ref = await req('/auth/refresh', { method: 'POST', body: { refreshToken: sRefresh } });
  const newAccess = ref.json?.data?.accessToken;
  assert(ref.status === 200 && Boolean(newAccess), 'POST /auth/refresh → new access token');

  // 5. Logout — access token stays valid (short-lived JWT), refresh must be revoked
  const out = await req('/auth/logout', { method: 'POST', token: newAccess });
  assert(out.status === 200 && out.json.success, 'POST /auth/logout → 200');
  const refAfter = await req('/auth/refresh', { method: 'POST', body: { refreshToken: sRefresh } });
  assert(refAfter.status === 401, 'POST /auth/refresh after logout → 401 (session revoked)');

  // 6. Admin login + member management
  const adminLogin = await req('/auth/login', {
    method: 'POST',
    body: { email: 'dheetantra@nasven.com', password: process.env.CI_ADMIN_PASSWORD || '' },
  });
  const aToken = adminLogin.json?.data?.tokens?.accessToken;
  assert(Boolean(aToken), 'Admin login (suite bootstrap)');

  // 6b. Dedicated admin auth gateway: normal accounts are refused server-side,
  // and an admin session refreshes only through the admin endpoint.
  const normalOnAdminApi = await req('/admin/auth/login', {
    method: 'POST',
    body: { email, password: pass },
  });
  assert(
    normalOnAdminApi.status === 403 && normalOnAdminApi.json?.error?.code === 'ADMIN_ACCESS_DENIED',
    'POST /admin/auth/login as STUDENT → 403 ADMIN_ACCESS_DENIED'
  );

  const adminGateway = await req('/admin/auth/login', {
    method: 'POST',
    body: { email: 'dheetantra@nasven.com', password: process.env.CI_ADMIN_PASSWORD || '' },
  });
  const gatewayRefresh = adminGateway.json?.data?.tokens?.refreshToken;
  assert(
    adminGateway.status === 200 && Boolean(adminGateway.json?.data?.tokens?.accessToken),
    'POST /admin/auth/login as superadmin → 200 tokens'
  );
  const adminRefresh = await req('/admin/auth/refresh', {
    method: 'POST',
    body: { refreshToken: gatewayRefresh },
  });
  assert(
    adminRefresh.status === 200 && Boolean(adminRefresh.json?.data?.accessToken),
    'POST /admin/auth/refresh as superadmin → 200 new access token'
  );

  const members = await req('/auth/users', { token: aToken });
  assert(members.status === 200 && members.json.success, 'GET /auth/users (admin) → 200');

  const memberEmail = `member.audit.${stamp}@nasven.com`;
  const createMember = await req('/auth/users', {
    method: 'POST',
    token: aToken,
    body: { email: memberEmail, fullName: 'ऑडिट सदस्य', role: 'STAFF' },
  });
  const memberId = createMember.json?.data?.userId || createMember.json?.data?.id;
  assert(createMember.status === 201 && Boolean(memberId), 'POST /auth/users (admin) → 201');

  const delMember = await req(`/auth/users/${memberId}`, { method: 'DELETE', token: aToken });
  assert(delMember.status === 200 && delMember.json.success, 'DELETE /auth/users/:id (admin) → 200');

  // 7. RBAC: student cannot list users
  const reLogin = await req('/auth/login', { method: 'POST', body: { email, password: pass } });
  const sToken2 = reLogin.json?.data?.tokens?.accessToken;
  const sRefresh2 = reLogin.json?.data?.tokens?.refreshToken;
  const studentUsers = await req('/auth/users', { token: sToken2 });
  assert(studentUsers.status === 403, 'GET /auth/users as STUDENT → 403 (RBAC)');

  const normalAdminRefresh = await req('/admin/auth/refresh', {
    method: 'POST',
    body: { refreshToken: sRefresh2 },
  });
  assert(
    normalAdminRefresh.status === 403 && normalAdminRefresh.json?.error?.code === 'ADMIN_ACCESS_DENIED',
    'POST /admin/auth/refresh as STUDENT → 403 ADMIN_ACCESS_DENIED'
  );

  // 8. Regular signup (org member) + cleanup
  const signupEmail = `signup.audit.${stamp}@nasven.com`;
  const signup = await req('/auth/signup', {
    method: 'POST',
    body: { email: signupEmail, password: pass, fullName: 'साइनअप ऑडिट' },
  });
  assert(signup.status === 201 && signup.json.success, 'POST /auth/signup → 201');
  const signupVerify = await req('/auth/verify-email', {
    method: 'POST',
    body: { email: signupEmail, otp: signup.json?.data?.devOtp },
  });
  assert(signupVerify.status === 200, 'POST /auth/verify-email → 200 (signup)');

  // 9. Forgot password (best-effort — may need SMTP)
  const forgot = await req('/auth/forgot-password', { method: 'POST', body: { email } });
  console.log(`[INFO] POST /auth/forgot-password → ${forgot.status} ${forgot.json?.success ? 'success' : (forgot.json?.error?.message || '')}`);

  // 10. 2FA enable/disable on a TEMP user (never the master admin)
  const twoFaEmail = `2fa.audit.${stamp}@nasven.com`;
  const twoFaReg = await req('/auth/student/register', {
    method: 'POST',
    body: { email: twoFaEmail, password: pass, fullName: '2FA ऑडिट साधक' },
  });
  const twoFaVerify = await req('/auth/verify-email', {
    method: 'POST',
    body: { email: twoFaEmail, otp: twoFaReg.json?.data?.devOtp },
  });
  assert(twoFaVerify.status === 200, 'POST /auth/verify-email → 200 (2FA user)');
  const twoFaLogin = await req('/auth/login', { method: 'POST', body: { email: twoFaEmail, password: pass } });
  const twoFaToken = twoFaLogin.json?.data?.tokens?.accessToken;
  const twoFaUserId = twoFaLogin.json?.data?.user?.id;

  // Legacy enable/disable are step-up gated: re-authenticate first.
  const twoFaReauth = await req('/auth/security/reauthenticate', {
    method: 'POST',
    token: twoFaToken,
    body: { password: pass },
  });
  assert(twoFaReauth.status === 200, 'POST /auth/security/reauthenticate → 200 (2FA user)');

  const enable2fa = await req('/auth/2fa/enable', { method: 'POST', token: twoFaToken });
  assert(enable2fa.status === 200 && enable2fa.json?.success, 'POST /auth/2fa/enable → 200');

  const disable2fa = await req('/auth/2fa/disable', {
    method: 'POST',
    token: twoFaToken,
    body: { currentPassword: pass },
  });
  assert(disable2fa.status === 200 && disable2fa.json?.success, 'POST /auth/2fa/disable → 200');

  // cleanup temp 2FA user
  const del2fa = await req(`/auth/users/${twoFaUserId}`, { method: 'DELETE', token: aToken });
  assert(del2fa.status === 200 && del2fa.json?.success, 'Cleanup: delete 2FA audit user');

  // 11. Cleanup: delete audit student
  const delStudent = await req(`/auth/users/${sUserId}`, { method: 'DELETE', token: aToken });
  assert(delStudent.status === 200 && delStudent.json.success, 'Cleanup: delete audit student');

  // 12. Wrong password → 401
  const badLogin = await req('/auth/login', { method: 'POST', body: { email, password: 'wrong-password' } });
  assert(badLogin.status === 401, 'POST /auth/login wrong password → 401');
}

runAuthSuite()
  .then(() => {
    console.log(`\n=== AUTH SUITE: ${passed} passed, ${failed} failed ===`);
    process.exit(failed === 0 ? 0 : 1);
  })
  .catch((err) => {
    console.error('Fatal:', err);
    process.exit(1);
  });