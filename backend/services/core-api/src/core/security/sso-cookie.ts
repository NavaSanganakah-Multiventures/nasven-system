/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Single Sign-On (SSO) Cookie Utility
 * Attaches shared session cookies across all *.nasven.com / *.navasanganakah.com subdomains.
 *
 * Security review H3: cookies are HttpOnly — no script can read them. The API
 * reads the access token from the cookie itself (see middlewares/auth.middleware.ts)
 * and the refresh token on /auth/refresh.
 */

import { Context } from 'hono';

function cookieDomain(c: Context): string {
  const host = c.req.header('host') || '';
  if (host.includes('nasven.com')) return '; Domain=.nasven.com';
  if (host.includes('navasanganakah.com')) return '; Domain=.navasanganakah.com';
  return '';
}

export function attachSsoCookie(c: Context, token: string): void {
  c.header(
    'Set-Cookie',
    `nasven_access_token=${token}; Path=/; Max-Age=900; HttpOnly; SameSite=Lax; Secure${cookieDomain(c)}`
  );
}

export function removeSsoCookie(c: Context): void {
  c.header(
    'Set-Cookie',
    `nasven_access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax; Secure${cookieDomain(c)}`
  );
}
