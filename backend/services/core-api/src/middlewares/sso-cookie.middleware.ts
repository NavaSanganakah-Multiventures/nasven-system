/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal SSO Cookie Middleware
 * Automatically attaches/clears cross-subdomain authentication cookies on *.nasven.com.
 *
 * Security review H3: both session cookies are HttpOnly, so no script on any
 * *.nasven.com origin can read them. The refresh token is read server-side by
 * POST /api/v1/auth/refresh, so the browser never needs its value.
 */

import { Context, Next } from 'hono';

const ACCESS_COOKIE = 'nasven_access_token';
const REFRESH_COOKIE = 'nasven_refresh_token';
const ACCESS_MAX_AGE = 15 * 60; // 15 minutes (matches JWT_ACCESS_EXPIRES_IN)
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

function cookieDomain(c: Context): string {
  const host = c.req.header('host') || '';
  if (host.includes('nasven.com')) return '; Domain=.nasven.com';
  if (host.includes('navasanganakah.com')) return '; Domain=.navasanganakah.com';
  return '';
}

function sessionCookie(name: string, value: string, maxAge: number, c: Context): string {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax; Secure${cookieDomain(c)}`;
}

function clearedCookie(name: string, c: Context): string {
  return `${name}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax; Secure${cookieDomain(c)}`;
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
        body?.tokens?.accessToken;
      const refreshToken =
        body?.data?.tokens?.refreshToken ||
        body?.data?.refreshToken ||
        body?.tokens?.refreshToken;

      if (token && typeof token === 'string') {
        c.res.headers.append(
          'Set-Cookie',
          sessionCookie(ACCESS_COOKIE, token, ACCESS_MAX_AGE, c)
        );
      }
      if (refreshToken && typeof refreshToken === 'string') {
        c.res.headers.append(
          'Set-Cookie',
          sessionCookie(REFRESH_COOKIE, refreshToken, REFRESH_MAX_AGE, c)
        );
      }
    } catch {
      // Non-JSON responses safely ignored
    }
  }
}

export async function ssoClearCookieMiddleware(c: Context, next: Next): Promise<void> {
  await next();
  c.res.headers.append('Set-Cookie', clearedCookie(ACCESS_COOKIE, c));
  c.res.headers.append('Set-Cookie', clearedCookie(REFRESH_COOKIE, c));
}
