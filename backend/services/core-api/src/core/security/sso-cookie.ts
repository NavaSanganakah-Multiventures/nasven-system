/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal Single Sign-On (SSO) Cookie Utility
 * Attaches shared session cookies across all *.nasven.com / *.navasanganakah.com subdomains.
 */

import { Context } from 'hono';

export function attachSsoCookie(c: Context, token: string): void {
  const host = c.req.header('host') || '';
  let domain = '';
  if (host.includes('nasven.com')) domain = '; Domain=.nasven.com';
  else if (host.includes('navasanganakah.com')) domain = '; Domain=.navasanganakah.com';

  c.header(
    'Set-Cookie',
    `nasven_access_token=${token}; Path=/; Max-Age=2592000; SameSite=Lax; Secure; HttpOnly${domain}`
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
