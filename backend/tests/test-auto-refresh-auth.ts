/**
 * Integration Test: Universal Auto-Refresh Token & Cookie Lifecycle
 * Verifies that:
 * 1. Register/Login returns accessToken, refreshToken, and sets SSO cookies.
 * 2. POST /api/v1/auth/refresh works via JSON body { refreshToken }.
 * 3. POST /api/v1/auth/refresh works via Cookie header (nasven_refresh_token).
 * 4. Refresh response provides new accessToken and returns fresh SSO cookies.
 * 5. Invalid / missing refresh token correctly rejects with HTTP 401.
 * 6. Logout clears both nasven_access_token and nasven_refresh_token cookies.
 */

import { app } from '../services/core-api/src/index';
import { sessionPolicy } from '../services/core-api/src/core/security/session-policy';
import {
  appendAdminRefreshCookie,
  appendSsoCookies,
} from '../services/core-api/src/middlewares/sso-cookie.middleware';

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
  console.log('\n===== RUNNING UNIVERSAL AUTO-REFRESH & SSO COOKIE TEST SUITE =====\n');

  // 0. Cookie writers themselves: Max-Age must track the session policy for
  // both the shared SSO cookies and the admin-console refresh cookie. A fake
  // context captures the appended Set-Cookie headers without needing a login.
  const fakeContext = () => {
    const headers = new Headers();
    return {
      headers,
      res: { headers },
      req: { header: () => 'api.nasven.com' },
    } as any;
  };
  const ssoCtx: any = fakeContext();
  appendSsoCookies(ssoCtx, 'access-dummy', 'refresh-dummy');
  const ssoCookies = ssoCtx.headers.get('set-cookie') || '';
  assert(ssoCookies.includes(`Max-Age=${sessionPolicy.accessTtlSeconds}`), 'SSO access cookie Max-Age follows JWT TTL');
  assert(
    ssoCookies.includes(`Max-Age=${Math.round(sessionPolicy.refreshMs / 1000)}`),
    'SSO refresh cookie Max-Age follows the sliding window'
  );
  const adminCtx: any = fakeContext();
  appendAdminRefreshCookie(adminCtx, 'admin-refresh-dummy');
  const adminCookie = adminCtx.headers.get('set-cookie') || '';
  assert(adminCookie.includes('nasven_admin_refresh_token=admin-refresh-dummy'), 'Admin refresh cookie is written');
  assert(
    adminCookie.includes(`Max-Age=${Math.round(sessionPolicy.refreshMs / 1000)}`),
    'Admin refresh cookie Max-Age follows the sliding window'
  );
  assert(adminCookie.includes('Path=/api/v1/admin/auth'), 'Admin refresh cookie keeps its scoped path');
  const stamp = Date.now();
  const email = `refresh.test.${stamp}@nasven.com`;
  const password = 'RefreshPassword@1234';

  // 1. User Registration (no session until the email is proven)
  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Universal Refresh Tester', email, password }),
  });
  const regJson = await regRes.json();
  assert(regRes.status === 201 && regJson.success, 'Registration succeeded (201)');
  assert(
    regJson.data?.requiresEmailVerification === true,
    'Registration requires email verification'
  );
  const devOtp = regJson.data?.devOtp;
  assert(typeof devOtp === 'string', 'Registration returned a dev verification code');

  const verifyRes = await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: devOtp }),
  });
  assert(verifyRes.status === 200, 'Registration code verifies the email (200)');

  // 1b. Login issues the session and SSO cookies.
  let loginRes = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  let loginJson = await loginRes.json();
  assert(loginRes.status === 200 && loginJson.success, 'Login succeeded after verification (200)');

  const accessToken = loginJson.data?.tokens?.accessToken;
  const refreshToken = loginJson.data?.tokens?.refreshToken;
  assert(Boolean(accessToken), 'Login returned accessToken');
  assert(Boolean(refreshToken), 'Login returned refreshToken');

  const loginCookies = loginRes.headers.get('set-cookie') || '';
  assert(loginCookies.includes('nasven_access_token'), 'Login set-cookie includes nasven_access_token');
  assert(loginCookies.includes('nasven_refresh_token'), 'Login set-cookie includes nasven_refresh_token');
  // Cookie lifetimes follow the session policy, not legacy hard-coded values:
  // access cookie = JWT TTL, refresh cookie = sliding refresh window.
  assert(
    loginCookies.includes(`Max-Age=${sessionPolicy.accessTtlSeconds}`),
    'Access cookie Max-Age matches the configured JWT TTL',
    loginCookies
  );
  assert(
    loginCookies.includes(`Max-Age=${Math.round(sessionPolicy.refreshMs / 1000)}`),
    'Refresh cookie Max-Age matches the sliding refresh window',
    loginCookies
  );

  // 2. Refresh via JSON Body
  const refBodyRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  const refBodyJson = await refBodyRes.json();
  assert(refBodyRes.status === 200 && refBodyJson.success, 'POST /auth/refresh via JSON body succeeded (200)');
  assert(Boolean(refBodyJson.data?.accessToken), 'Refresh returned new accessToken');
  assert(Boolean(refBodyJson.data?.refreshToken), 'Refresh returned refreshToken');

  const refBodyCookies = refBodyRes.headers.get('set-cookie') || '';
  assert(refBodyCookies.includes('nasven_access_token'), 'Refresh response sets updated nasven_access_token cookie');
  assert(refBodyCookies.includes('nasven_refresh_token'), 'Refresh response sets updated nasven_refresh_token cookie');

  // 3. Refresh via Cookie Header (Zero body)
  const refCookieRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      cookie: `nasven_refresh_token=${refreshToken}`,
    },
    body: JSON.stringify({}),
  });
  const refCookieJson = await refCookieRes.json();
  assert(refCookieRes.status === 200 && refCookieJson.success, 'POST /auth/refresh via Cookie header succeeded (200)');
  assert(Boolean(refCookieJson.data?.accessToken), 'Cookie refresh returned fresh accessToken');

  // 4. Login was already exercised in step 1b; the same session powers 4b/4c.

  // 4b. Cross-subdomain SSO: the access cookie alone authenticates a request.
  const cookieMe = await app.request('/api/v1/auth/me', {
    method: 'GET',
    headers: { cookie: `nasven_access_token=${loginJson.data?.tokens?.accessToken}` },
  });
  assert(cookieMe.status === 200, 'GET /auth/me succeeds with only the SSO access cookie');

  // 4c. Logout with no Bearer token at all (expired access token path) still
  // revokes the session named by the refresh cookie.
  const cookieLogout = await app.request('/api/v1/auth/logout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      cookie: `nasven_refresh_token=${loginJson.data?.tokens?.refreshToken}`,
    },
    body: JSON.stringify({}),
  });
  assert(cookieLogout.status === 200, 'Logout works with only the refresh cookie');
  const revokedRefresh = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: loginJson.data?.tokens?.refreshToken }),
  });
  assert(revokedRefresh.status === 401, 'Refresh token is revoked after cookie-only logout');

  // 5. Invalid / Non-existent Refresh Token returns 401
  const badRefRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: 'invalid-non-existent-refresh-token-xyz' }),
  });
  assert(badRefRes.status === 401, 'Invalid refresh token rejected with 401 Unauthorized');

  // 6. Missing Refresh Token returns 400 or 401
  const emptyRefRes = await app.request('/api/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  assert(emptyRefRes.status === 400 || emptyRefRes.status === 401, 'Empty refresh token rejected appropriately');

  // 7. Logout clears cookies
  const logoutRes = await app.request('/api/v1/auth/logout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const logoutCookies = logoutRes.headers.get('set-cookie') || '';
  assert(
    logoutCookies.includes('nasven_access_token=;') || logoutCookies.includes('Max-Age=0'),
    'Logout clears nasven_access_token cookie'
  );
  assert(
    logoutCookies.includes('nasven_refresh_token=;') || logoutCookies.includes('Max-Age=0'),
    'Logout clears nasven_refresh_token cookie'
  );

  console.log(`\n==================================================`);
  console.log(`TOTAL PASSED: ${passed}`);
  console.log(`TOTAL FAILED: ${failed}`);
  console.log(`==================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
