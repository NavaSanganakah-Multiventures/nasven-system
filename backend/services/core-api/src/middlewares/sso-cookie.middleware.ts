/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal IdP Session Cookie Middleware
 *
 * Attaches and clears HttpOnly IdP session cookies (`nasven_access_token`,
 * `nasven_refresh_token`) on the core API origin (`api.nasven.com`).
 * Frontends authenticate exclusively via OpenID Connect (Authorization Code + PKCE)
 * against `/api/v1/oauth/authorize`, so no frontend needs to read cookies via JS.
 */

import { Context, Next } from 'hono';
import { sessionPolicy } from '../core/security/session-policy';

// Cookie lifetimes follow the session policy (#584): the access cookie carries
// the short-lived JWT, the refresh cookie spans the sliding refresh window.
// (Previously hard-coded 2h / 30d, which silently logged cookie-reliant
// clients out at 30 days while the server session lived for 90.)
function accessCookieMaxAge(): number {
  return sessionPolicy.accessTtlSeconds;
}

function refreshCookieMaxAge(): number {
  return Math.round(sessionPolicy.refreshMs / 1000);
}

const ALLOWED_NASVEN_API_HOSTS = new Set(['api.nasven.com', 'nasven.com']);
const ALLOWED_NAVA_API_HOSTS = new Set(['api.navasanganakah.com', 'navasanganakah.com']);

function cookieAttributes(c: Context): { domain: string; secure: string } {
  const host = (c.req.header('host') || '').toLowerCase();
  const hostname = host.split(':')[0];
  const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1';
  let domain = '';
  if (ALLOWED_NASVEN_API_HOSTS.has(hostname)) {
    domain = '; Domain=.nasven.com';
  } else if (ALLOWED_NAVA_API_HOSTS.has(hostname)) {
    domain = '; Domain=.navasanganakah.com';
  }
  return {
    domain,
    secure: isLoopback ? '' : '; Secure',
  };
}

export function appendSsoCookies(c: Context, token?: string, refreshToken?: string): void {
  const { domain, secure } = cookieAttributes(c);
  if (token && typeof token === 'string') {
    c.res.headers.append(
      'Set-Cookie',
      `nasven_access_token=${token}; Path=/; Max-Age=${accessCookieMaxAge()}; SameSite=Lax; HttpOnly${secure}${domain}`
    );
  }
  if (refreshToken && typeof refreshToken === 'string') {
    c.res.headers.append(
      'Set-Cookie',
      `nasven_refresh_token=${refreshToken}; Path=/; Max-Age=${refreshCookieMaxAge()}; SameSite=Lax; HttpOnly${secure}${domain}`
    );
  }
}

/**
 * Admin-console refresh cookie (audit 2026-12-13, phase 2): a dedicated,
 * HOST-ONLY (no Domain attribute) HttpOnly cookie scoped to
 * Path=/api/v1/admin/auth. Unlike the shared SSO cookies above, it is never
 * visible to public-portal origins — preserving the admin console's session
 * isolation (see admin-auth.routes.ts) while keeping the long-lived refresh
 * token out of frontend localStorage.
 */
export const ADMIN_REFRESH_COOKIE = 'nasven_admin_refresh_token';
const ADMIN_REFRESH_COOKIE_PATH = '/api/v1/admin/auth';

export function appendAdminRefreshCookie(c: Context, refreshToken?: string | null): void {
  if (!refreshToken || typeof refreshToken !== 'string') return;
  const { secure } = cookieAttributes(c);
  c.res.headers.append(
    'Set-Cookie',
    `${ADMIN_REFRESH_COOKIE}=${refreshToken}; Path=${ADMIN_REFRESH_COOKIE_PATH}; Max-Age=${refreshCookieMaxAge()}; SameSite=Lax; HttpOnly${secure}`
  );
}

export function clearAdminRefreshCookie(c: Context): void {
  const { secure } = cookieAttributes(c);
  c.res.headers.append(
    'Set-Cookie',
    `${ADMIN_REFRESH_COOKIE}=; Path=${ADMIN_REFRESH_COOKIE_PATH}; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; HttpOnly${secure}`
  );
}

export async function ssoClearAdminCookieMiddleware(c: Context, next: Next): Promise<void> {
  await next();
  clearAdminRefreshCookie(c);
}

function expireCookie(c: Context, name: string, secure: string, domain: string): void {
  c.res.headers.append(
    'Set-Cookie',
    `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; HttpOnly${secure}${domain}`
  );
}

export function clearSsoCookies(c: Context): void {
  const { domain, secure } = cookieAttributes(c);
  for (const name of ['nasven_access_token', 'nasven_refresh_token']) {
    if (domain) expireCookie(c, name, secure, domain);
    expireCookie(c, name, secure, '');
  }
}

export async function ssoAttachCookieMiddleware(c: Context, next: Next): Promise<void> {
  await next();
  if (c.res.status === 200 || c.res.status === 201) {
    try {
      const cloned = c.res.clone();
      const body = await cloned.json();
      const token =
        body?.data?.tokens?.accessToken ||
        body?.data?.accessToken ||
        body?.data?.token ||
        body?.tokens?.accessToken ||
        body?.access_token;
      const refreshToken =
        body?.data?.tokens?.refreshToken ||
        body?.data?.refreshToken ||
        body?.tokens?.refreshToken ||
        body?.refresh_token;
      appendSsoCookies(c, token, refreshToken);
    } catch {
      // Non-JSON responses safely ignored
    }
  }
}

export async function ssoClearCookieMiddleware(c: Context, next: Next): Promise<void> {
  await next();
  clearSsoCookies(c);
}
