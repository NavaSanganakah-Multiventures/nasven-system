/**
 * No-DB Unit & Integration Test: OpenID Connect (OIDC) Provider
 *
 * Exercises the full OIDC Core 1.0 flow against the in-memory mock store:
 *  - /.well-known/openid-configuration & /.well-known/jwks.json
 *  - /api/v1/oauth/authorize with scope=openid profile email, PKCE S256 & nonce
 *  - prompt=login forces login console; prompt=none returns login_required
 *  - /api/v1/oauth/token returns access_token, refresh_token & id_token (nonce, at_hash, aud, sub)
 *  - /api/v1/oauth/userinfo returns standard OIDC claims
 *  - grant_type=refresh_token renews access_token + id_token
 *  - /api/v1/oauth/logout clears IdP cookies and redirects safely to registered origin
 */

import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { app } from '../services/core-api/src/index';

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string) {
  if (cond) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

async function run() {
  console.log('\n=========== OPENID CONNECT (OIDC) PROVIDER SUITE ===========\n');

  // 1. Discovery & JWKS
  const discRes = await app.request('/.well-known/openid-configuration');
  const disc = await discRes.json();
  assert(
    discRes.status === 200 &&
      disc.authorization_endpoint?.endsWith('/api/v1/oauth/authorize') &&
      disc.token_endpoint?.endsWith('/api/v1/oauth/token') &&
      disc.userinfo_endpoint?.endsWith('/api/v1/oauth/userinfo') &&
      disc.end_session_endpoint?.endsWith('/api/v1/oauth/logout') &&
      Array.isArray(disc.scopes_supported) &&
      disc.scopes_supported.includes('openid'),
    'OIDC Discovery document exposes all standard endpoints and openid scope'
  );

  const jwksRes = await app.request('/.well-known/jwks.json');
  const jwks = await jwksRes.json();
  assert(jwksRes.status === 200 && Array.isArray(jwks.keys), 'JWKS endpoint responds with keys array');

  // 2. Register & verify a test user, then sign in to acquire IdP cookies
  const stamp = Date.now();
  const email = `oidc.user.${stamp}@nasven.com`;
  const password = 'OidcPassword@2026';

  const regRes = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'OIDC Seeker', email, password }),
  });
  const regJson = await regRes.json();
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
  const idpAccessCookie = loginJson.data?.tokens?.accessToken;
  const setCookie = loginRes.headers.get('set-cookie') || '';
  assert(
    loginRes.status === 200 && setCookie.includes('HttpOnly'),
    'IdP login sets HttpOnly session cookies'
  );

  const pururupa = process.argv.includes('--pururupa');
  const clientId = pururupa ? 'nasven_pururupa_web' : 'nasven_astrology_web';
  const redirectUri = pururupa
    ? 'https://pururupa.nasven.com/auth/callback'
    : 'https://astrology.nasven.com/auth/callback';
  const logoutUri = new URL('/', redirectUri).href;

  // 3. prompt=none when unauthenticated returns login_required
  const noneRes = await app.request(
    `/api/v1/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&prompt=none&state=s_none&code_challenge=${'a'.repeat(43)}&code_challenge_method=S256`
  );
  const noneLoc = noneRes.headers.get('location') || '';
  assert(
    noneRes.status === 302 && noneLoc.includes('error=login_required') && noneLoc.includes('state=s_none'),
    'prompt=none without session redirects with error=login_required'
  );

  // 4. prompt=login with active session still redirects to login console with issuer-based return_to
  const promptLoginRes = await app.request(
    `/api/v1/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&prompt=login&state=s_login&code_challenge=${'a'.repeat(43)}&code_challenge_method=S256`,
    { headers: { cookie: `nasven_access_token=${idpAccessCookie}` } }
  );
  const promptLoginLoc = promptLoginRes.headers.get('location') || '';
  const loginReturnTo = promptLoginLoc ? new URL(promptLoginLoc).searchParams.get('return_to') || '' : '';
  assert(
    promptLoginRes.status === 302 &&
      promptLoginLoc.includes('/login') &&
      promptLoginLoc.includes('prompt=login') &&
      loginReturnTo.startsWith(disc.issuer) &&
      !loginReturnTo.includes('prompt=login'),
    'prompt=login forces fresh authentication with issuer-canonical return_to'
  );

  // 5. Full PKCE + nonce OIDC authorize -> token -> id_token -> userinfo
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const nonce = 'nonce-' + crypto.randomBytes(8).toString('hex');

  const authRes = await app.request(
    `/api/v1/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent('openid profile email')}&state=st123&nonce=${nonce}&code_challenge=${challenge}&code_challenge_method=S256`,
    { headers: { cookie: `nasven_access_token=${idpAccessCookie}` } }
  );
  const authLoc = authRes.headers.get('location') || '';
  const code = authLoc ? new URL(authLoc).searchParams.get('code') : null;
  assert(authRes.status === 302 && Boolean(code), 'Authorize issues single-use OIDC code');

  const tokenRes = await app.request('/api/v1/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });
  const tokenJson = await tokenRes.json();
  const idToken = tokenJson.id_token as string;
  const decoded = idToken ? (jwt.decode(idToken) as Record<string, any>) : null;
  assert(
    tokenRes.status === 200 &&
      Boolean(tokenJson.access_token) &&
      Boolean(idToken) &&
      decoded?.aud === clientId &&
      decoded?.nonce === nonce &&
      decoded?.email === email &&
      decoded?.email_verified === true &&
      Boolean(decoded?.at_hash),
    'Token endpoint returns valid OIDC id_token with aud, nonce, email_verified, and at_hash'
  );

  const userinfoRes = await app.request('/api/v1/oauth/userinfo', {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
  });
  const userinfo = await userinfoRes.json();
  assert(
    userinfoRes.status === 200 && userinfo.sub === decoded?.sub && userinfo.email === email,
    '/api/v1/oauth/userinfo returns matching OIDC claims'
  );

  // 6. grant_type=refresh_token
  const refRes = await app.request('/api/v1/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: tokenJson.refresh_token,
    }),
  });
  const refJson = await refRes.json();
  assert(
    refRes.status === 200 && Boolean(refJson.access_token) && Boolean(refJson.id_token),
    'grant_type=refresh_token renews access_token and id_token'
  );

  // 7. RP-initiated logout clears cookies and refuses unregistered redirect hosts
  const badLogoutRes = await app.request(
    `/api/v1/oauth/logout?post_logout_redirect_uri=${encodeURIComponent('https://evil.example/')}`,
    { headers: { cookie: `nasven_access_token=${idpAccessCookie}` } }
  );
  assert(badLogoutRes.status === 200, 'Logout ignores unregistered post_logout_redirect_uri');

  const goodLogoutRes = await app.request(
    `/api/v1/oauth/logout?post_logout_redirect_uri=${encodeURIComponent(logoutUri)}`,
    {
      headers: {
        cookie: `nasven_access_token=${idpAccessCookie}; nasven_refresh_token=${tokenJson.refresh_token}`,
      },
    }
  );
  assert(
    goodLogoutRes.status === 302 &&
      goodLogoutRes.headers.get('location') === logoutUri &&
      goodLogoutRes.headers.get('cache-control') === 'no-store' &&
      (goodLogoutRes.headers.get('set-cookie') || '').includes('nasven_access_token=;') &&
      (goodLogoutRes.headers.get('set-cookie') || '').includes('nasven_refresh_token=;'),
    'Logout clears IdP cookies, sets no-store, and redirects to registered post_logout_redirect_uri'
  );

  // Refresh token from cookie must also be revoked even when access cookie was present
  const postLogoutRefreshRes = await app.request('/api/v1/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: tokenJson.refresh_token,
    }),
  });
  assert(
    postLogoutRefreshRes.status === 400,
    'Refresh token from cookie is revoked when OIDC logout runs alongside access cookie'
  );

  console.log(`\n=== OIDC PROVIDER SUITE (${clientId}): ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal OIDC test error:', err);
  process.exit(1);
});
