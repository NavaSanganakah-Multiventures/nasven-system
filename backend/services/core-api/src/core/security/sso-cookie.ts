/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Single Sign-On (SSO) Cookie Utility
 * Attaches shared session cookies across all *.nasven.com / *.navasanganakah.com subdomains.
 *
 * These cookies are intentionally **not** HttpOnly. Cross-subdomain SSO works by
 * every app reading `nasven_access_token` / `nasven_refresh_token` from
 * `document.cookie` and mirroring it into its own storage. Adding HttpOnly here
 * silently breaks that sync (the browser sends the cookie, but no app can read
 * it), so it must not be "hardened" back without redesigning SSO first.
 */

import { Context } from 'hono';

export function attachSsoCookie(c: Context, token: string): void {
  const host = c.req.header('host') || '';
  let domain = '';
  if (host.includes('nasven.com')) domain = '; Domain=.nasven.com';
  else if (host.includes('navasanganakah.com')) domain = '; Domain=.navasanganakah.com';

  c.header(
    'Set-Cookie',
    `nasven_access_token=${token}; Path=/; Max-Age=7200; SameSite=Lax; Secure${domain}`
  );
}

export function removeSsoCookie(c: Context): void {
  const host = c.req.header('host') || '';
  let domain = '';
  if (host.includes('nasven.com')) domain = '; Domain=.nasven.com';
  else if (host.includes('navasanganakah.com')) domain = '; Domain=.navasanganakah.com';

  c.header(
    'Set-Cookie',
    `nasven_access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure${domain}`
  );
}
