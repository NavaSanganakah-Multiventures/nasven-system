/**
 * Integration Test: OAuth 2.0 authorization-code grant.
 *
 * Runs against a live Core API (127.0.0.1:3000) with NODE_ENV=development.
 *
 * Regression guards:
 *  - client registration is superadmin-only;
 *  - an unauthenticated authorize request goes to the login console with the
 *    original URL in return_to, and comes back to the client after login;
 *  - an unknown client or unregistered redirect URI never redirects;
 *  - codes are bound to one client, one exact redirect URI and one scope;
 *  - a confidential client needs the right secret; a public client needs PKCE;
 *  - a code is single-use and rejected after a successful exchange;
 *  - the issued token works on an existing protected endpoint;
 *  - deactivating a client immediately blocks authorize.
 */
export {};

import crypto from 'node:crypto';
import { sessionPolicy } from '../services/core-api/src/core/security/session-policy';

const BASE = 'http://127.0.0.1:3000/api/v1';
const SUPERADMIN_EMAIL = 'dheetantra@nasven.com';
const SUPERADMIN_PASSWORD = process.env.CI_ADMIN_PASSWORD || '';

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

interface ReqOptions {
  method?: string;
  body?: Record<string, unknown>;
  form?: string;
  token?: string;
}

async function req(path: string, options: ReqOptions = {}) {
  const headers: Record<string, string> = {};
  if (options.body) headers['Content-Type'] = 'application/json';
  if (options.form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  try {
    const res = await fetch(`${BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.form ?? (options.body ? JSON.stringify(options.body) : undefined),
      redirect: 'manual',
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, json, location: res.headers.get('location') || '', setCookie: res.headers.get('set-cookie') || '' };
  } catch {
    return { status: 0, json: null, location: '', setCookie: '' };
  }
}

function authorizeQuery(clientId: string, redirectUri: string, extra: Record<string, string> = {}) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    ...extra,
  });
  return `/oauth/authorize?${params.toString()}`;
}

function codeFromLocation(location: string): string | null {
  try {
    return new URL(location).searchParams.get('code');
  } catch {
    return null;
  }
}

function errorFromLocation(location: string): string | null {
  try {
    return new URL(location).searchParams.get('error');
  } catch {
    return null;
  }
}

async function registerVerifiedUser(stamp: number): Promise<{ email: string; password: string; token: string }> {
  const email = `oauth.user.${stamp}@nasven.com`;
  const password = 'OAuthPass@12345';

  const reg = await req('/auth/register', {
    method: 'POST',
    body: { email, password, fullName: 'OAuth परीक्षण' },
  });
  await req('/auth/verify-email', {
    method: 'POST',
    body: { email, otp: reg.json?.data?.devOtp },
  });
  const login = await req('/auth/login', { method: 'POST', body: { email, password } });
  return { email, password, token: login.json?.data?.tokens?.accessToken || '' };
}

async function main() {
  console.log('\n=========== OAUTH AUTHORIZATION CODE SUITE ===========\n');
  const stamp = Date.now();
  const redirectUri = 'https://astrology.nasven.com/auth/callback';

  // 1. Superadmin client registration
  const adminLogin = await req('/admin/auth/login', {
    method: 'POST',
    body: { email: SUPERADMIN_EMAIL, password: SUPERADMIN_PASSWORD },
  });
  const adminToken: string = adminLogin.json?.data?.tokens?.accessToken;
  assert(adminLogin.status === 200 && Boolean(adminToken), 'Seeded superadmin logs in');

  const user = await registerVerifiedUser(stamp);
  assert(Boolean(user.token), 'Verified test user logs in');

  const forbidden = await req('/admin/auth/oauth/clients', {
    method: 'POST',
    token: user.token,
    body: { name: 'Nope', redirectUris: [redirectUri] },
  });
  assert(forbidden.status === 403 && forbidden.json?.error?.code === 'SUPERADMIN_ONLY', 'Normal user cannot create an OAuth client');

  const created = await req('/admin/auth/oauth/clients', {
    method: 'POST',
    token: adminToken,
    body: { name: `Confidential ${stamp}`, redirectUris: [redirectUri], isPublic: false },
  });
  const clientId: string = created.json?.data?.clientId;
  const clientSecret: string = created.json?.data?.clientSecret;
  assert(created.status === 201 && Boolean(clientId) && Boolean(clientSecret), 'Superadmin creates a confidential client');
  assert(created.json?.data?.redirectUris?.[0] === redirectUri, 'Client keeps the exact registered redirect URI');

  // 2. Authorize request validation
  const anon = await req(authorizeQuery(clientId, redirectUri, { state: 'login-state' }));
  assert(
    anon.status === 302 && anon.location.includes('/login') && anon.location.includes('return_to='),
    'Unauthenticated authorize redirects to the login console with return_to'
  );

  const badClient = await req(authorizeQuery('nvs_missing', redirectUri), { token: user.token });
  assert(badClient.status === 400 && badClient.json?.error === 'invalid_client' && !badClient.location, 'Unknown client is refused without a redirect');

  const badRedirect = await req(authorizeQuery(clientId, 'https://evil.example/callback'), { token: user.token });
  assert(badRedirect.status === 400 && badRedirect.json?.error === 'invalid_redirect_uri' && !badRedirect.location, 'Unregistered redirect URI is refused without a redirect');

  const badResponseType = await req(
    authorizeQuery(clientId, redirectUri, { response_type: 'token', state: 's1' }),
    { token: user.token }
  );
  assert(
    badResponseType.status === 302 &&
      errorFromLocation(badResponseType.location) === 'unsupported_response_type' &&
      new URL(badResponseType.location).searchParams.get('state') === 's1',
    'Unsupported response_type returns an OAuth error to the redirect URI with state'
  );

  const badScope = await req(
    authorizeQuery(clientId, redirectUri, { scope: 'admin:everything' }),
    { token: user.token }
  );
  assert(
    badScope.status === 302 && errorFromLocation(badScope.location) === 'invalid_scope',
    'Unsupported scope returns invalid_scope'
  );

  // 3. Successful authorization + confidential exchange
  const authorized = await req(
    authorizeQuery(clientId, redirectUri, { state: 'abc123', scope: 'profile' }),
    { token: user.token }
  );
  const code = codeFromLocation(authorized.location);
  assert(
    authorized.status === 302 && Boolean(code) &&
      new URL(authorized.location).origin + new URL(authorized.location).pathname === redirectUri &&
      new URL(authorized.location).searchParams.get('state') === 'abc123',
    'Authorized request redirects to the client with a code and echoed state'
  );

  const exchange = (secret: string, redirect = redirectUri) =>
    req('/oauth/token', {
      method: 'POST',
      body: {
        grant_type: 'authorization_code',
        code,
        client_id: clientId,
        redirect_uri: redirect,
        client_secret: secret,
      },
    });

  const wrongSecret = await exchange('wrong-secret');
  assert(wrongSecret.status === 401 && wrongSecret.json?.error === 'invalid_client', 'Wrong client_secret is refused');

  const wrongRedirect = await exchange(clientSecret, 'https://astrology.nasven.com/other');
  assert(wrongRedirect.status === 400 && wrongRedirect.json?.error === 'invalid_grant', 'redirect_uri mismatch at token exchange is refused');

  const tokenRes = await req('/oauth/token', {
    method: 'POST',
    form: new URLSearchParams({
      grant_type: 'authorization_code',
      code: code!,
      client_id: clientId,
      redirect_uri: redirectUri,
      client_secret: clientSecret,
    }).toString(),
  });
  const accessToken: string = tokenRes.json?.access_token;
  assert(
    tokenRes.status === 200 && Boolean(accessToken) && tokenRes.json?.token_type === 'Bearer' &&
      tokenRes.json?.expires_in === sessionPolicy.accessTtlSeconds && tokenRes.json?.scope === 'profile',
    'Confidential client exchanges the code for a bearer token (form body)'
  );

  const me = await req('/auth/me', { token: accessToken });
  assert(me.status === 200 && me.json?.data?.email === user.email, 'OAuth access token works on /auth/me');

  // The token endpoint also attaches the HttpOnly SSO cookies so browser OIDC
  // clients can refresh by cookie instead of persisting refresh tokens.
  const tokenSetCookie = tokenRes.setCookie ?? '';
  assert(tokenSetCookie.includes('nasven_access_token='), 'Token exchange sets the access SSO cookie', tokenSetCookie);
  assert(tokenSetCookie.includes('nasven_refresh_token='), 'Token exchange sets the refresh SSO cookie', tokenSetCookie);
  // Per-cookie HttpOnly: split the combined header at cookie boundaries and
  // require the flag on every segment, not just once overall.
  const cookieSegments = tokenSetCookie.split(/,\s*(?=nasven_)/).filter((s) => s.includes('nasven_'));
  assert(
    cookieSegments.length >= 2 && cookieSegments.every((s) => s.includes('HttpOnly')),
    'Every SSO cookie from token exchange is HttpOnly',
    tokenSetCookie
  );
  assert(
    tokenSetCookie.includes(`Max-Age=${Math.round(sessionPolicy.refreshMs / 1000)}`),
    'Refresh SSO cookie Max-Age follows the sliding window',
    tokenSetCookie
  );

  const replay = await exchange(clientSecret);
  assert(replay.status === 400 && replay.json?.error === 'invalid_grant', 'Used authorization code cannot be replayed');

  // 4. Public client + PKCE
  const publicClient = await req('/admin/auth/oauth/clients', {
    method: 'POST',
    token: adminToken,
    body: { name: `Public ${stamp}`, redirectUris: [redirectUri], isPublic: true },
  });
  const publicId: string = publicClient.json?.data?.clientId;
  assert(publicClient.status === 201 && Boolean(publicId) && publicClient.json?.data?.clientSecret === null, 'Superadmin creates a public client without a secret');

  const noPkce = await req(authorizeQuery(publicId, redirectUri), { token: user.token });
  assert(
    noPkce.status === 302 && errorFromLocation(noPkce.location) === 'pkce_required',
    'Public client without a code_challenge gets pkce_required'
  );

  const verifier = crypto.randomBytes(40).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const pkceAuthorize = await req(
    authorizeQuery(publicId, redirectUri, {
      scope: 'openid profile email',
      nonce: 'realdb-nonce-1',
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }),
    { token: user.token }
  );
  const pkceCode = codeFromLocation(pkceAuthorize.location);
  assert(pkceAuthorize.status === 302 && Boolean(pkceCode), 'Public client authorize with S256 challenge issues a code');

  const pkceExchange = (codeVerifier?: string) =>
    req('/oauth/token', {
      method: 'POST',
      body: {
        grant_type: 'authorization_code',
        code: pkceCode,
        client_id: publicId,
        redirect_uri: redirectUri,
        ...(codeVerifier ? { code_verifier: codeVerifier } : {}),
      },
    });

  const noVerifier = await pkceExchange();
  assert(noVerifier.status === 400 && noVerifier.json?.error === 'invalid_grant', 'Missing code_verifier is refused');

  const badVerifier = await pkceExchange(crypto.randomBytes(40).toString('base64url'));
  assert(badVerifier.status === 400 && badVerifier.json?.error === 'invalid_grant', 'Wrong code_verifier is refused');

  const publicToken = await pkceExchange(verifier);
  assert(
    publicToken.status === 200 && Boolean(publicToken.json?.access_token) && Boolean(publicToken.json?.id_token),
    'Correct PKCE verifier returns access_token and OIDC id_token'
  );
  const userinfo = await req('/oauth/userinfo', { token: publicToken.json?.access_token });
  assert(
    userinfo.status === 200 && userinfo.json?.email === user.email,
    '/oauth/userinfo returns OIDC user claims'
  );

  // F10: id_token carries a real auth_time and its lifetime matches the
  // access-token TTL (was a fixed 2h with auth_time always "now").
  const decodeIdToken = (t?: string) => {
    try {
      return JSON.parse(Buffer.from(String(t).split('.')[1] || '', 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  };
  const idClaims = decodeIdToken(publicToken.json?.id_token);
  assert(
    idClaims &&
      typeof idClaims.auth_time === 'number' &&
      idClaims.auth_time <= Math.floor(Date.now() / 1000) &&
      idClaims.exp - idClaims.iat === sessionPolicy.accessTtlSeconds,
    'id_token auth_time present; lifetime aligned with access TTL'
  );

  // F4: a refresh token bound to one client must not exchange at another
  // public client, and the refused attempt must not rotate/burn it.
  const otherPublic = await req('/admin/auth/oauth/clients', {
    method: 'POST',
    token: adminToken,
    body: { name: `Other ${stamp}`, redirectUris: [redirectUri], isPublic: true },
  });
  const otherPublicId: string = otherPublic.json?.data?.clientId;
  assert(otherPublic.status === 201 && Boolean(otherPublicId), 'Superadmin creates a second public client');

  const wrongClientRefresh = await req('/oauth/token', {
    method: 'POST',
    body: {
      grant_type: 'refresh_token',
      refresh_token: publicToken.json?.refresh_token,
      client_id: otherPublicId,
    },
  });
  assert(
    wrongClientRefresh.status === 400 && wrongClientRefresh.json?.error === 'invalid_grant',
    'Refresh token bound to another client is refused'
  );

  const okRefresh = await req('/oauth/token', {
    method: 'POST',
    body: {
      grant_type: 'refresh_token',
      refresh_token: publicToken.json?.refresh_token,
      client_id: publicId,
      scope: 'openid profile email',
    },
  });
  assert(
    okRefresh.status === 200 && Boolean(okRefresh.json?.refresh_token),
    'Bound client can still refresh after the wrong-client refusal'
  );
  const refreshedClaims = decodeIdToken(okRefresh.json?.id_token);
  assert(
    refreshedClaims &&
      typeof refreshedClaims.auth_time === 'number' &&
      refreshedClaims.auth_time <= Math.floor(Date.now() / 1000),
    'Refresh-grant id_token threads the session auth_time'
  );

  // 5. Deactivation is immediate
  const doomed = await req('/admin/auth/oauth/clients', {
    method: 'POST',
    token: adminToken,
    body: { name: `Doomed ${stamp}`, redirectUris: [redirectUri], isPublic: false },
  });
  const doomedId: string = doomed.json?.data?.clientId;
  const removed = await req(`/admin/auth/oauth/clients/${doomedId}`, { method: 'DELETE', token: adminToken });
  assert(removed.status === 200 && removed.json?.data?.deactivated === true, 'Superadmin deactivates a client');

  const afterRemoval = await req(authorizeQuery(doomedId, redirectUri), { token: user.token });
  assert(
    afterRemoval.status === 400 && afterRemoval.json?.error === 'invalid_client',
    'Deactivated client can no longer start an authorization'
  );

  console.log(`\n=== OAUTH AUTHORIZATION CODE SUITE: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal error in OAuth suite:', err);
  process.exit(1);
});
