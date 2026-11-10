/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Universal SSO Cookie Middleware
 * Automatically attaches/clears cross-subdomain authentication cookies on *.nasven.com.
 */

import { Context, Next } from 'hono';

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

      const host = c.req.header('host') || '';
      let domain = '';
      if (host.includes('nasven.com')) domain = '; Domain=.nasven.com';
      else if (host.includes('navasanganakah.com')) domain = '; Domain=.navasanganakah.com';

      if (token && typeof token === 'string') {
        c.res.headers.append(
          'Set-Cookie',
          `nasven_access_token=${token}; Path=/; Max-Age=2592000; SameSite=Lax; Secure; HttpOnly${domain}`
        );
      }
      if (refreshToken && typeof refreshToken === 'string') {
        c.res.headers.append(
          'Set-Cookie',
          `nasven_refresh_token=${refreshToken}; Path=/; Max-Age=2592000; SameSite=Lax; Secure; HttpOnly${domain}`
        );
      }
    } catch {
      // Non-JSON responses safely ignored
    }
  }
}

export async function ssoClearCookieMiddleware(c: Context, next: Next): Promise<void> {
  await next();
  const host = c.req.header('host') || '';
  let domain = '';
  if (host.includes('nasven.com')) domain = '; Domain=.nasven.com';
  else if (host.includes('navasanganakah.com')) domain = '; Domain=.navasanganakah.com';

  c.res.headers.append(
    'Set-Cookie',
    `nasven_access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure${domain}`
  );
  c.res.headers.append(
    'Set-Cookie',
    `nasven_refresh_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure${domain}`
  );
}
