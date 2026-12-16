/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OpenID Connect (OIDC) Discovery, JWKS, UserInfo & RP-Initiated Logout Controller
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { clearSsoCookies } from '../../middlewares/sso-cookie.middleware';
import { readAccessToken } from '../../middlewares/auth.middleware';
import { CryptoEngine } from '../../core/security/crypto';
import { AuthService } from './auth.service';
import { OidcService, resolveOidcIssuer } from './oidc.service';

async function isAllowedPostLogoutUri(raw: string): Promise<string | null> {
  try {
    const target = new URL(raw);
    if (target.hash) return null;
    const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname);
    if (target.protocol !== 'https:' && !(isLoopback && target.protocol === 'http:')) {
      return null;
    }

    const res = await db.query<{ redirect_uris: string[] }>(
      `SELECT redirect_uris FROM oauth_clients WHERE is_active = TRUE`
    );
    const allowedOrigins = new Set<string>();
    for (const row of res.rows) {
      const uris = Array.isArray(row.redirect_uris) ? row.redirect_uris : [];
      for (const uri of uris) {
        try {
          allowedOrigins.add(new URL(uri).origin);
        } catch {
          // ignore malformed row
        }
      }
    }
    return allowedOrigins.has(target.origin) ? target.toString() : null;
  } catch {
    return null;
  }
}

export class OidcController {
  public static async discovery(c: Context) {
    const issuer = resolveOidcIssuer(c);
    c.header('Cache-Control', 'public, max-age=300');
    return c.json(OidcService.getDiscovery(issuer));
  }

  public static async jwks(c: Context) {
    c.header('Cache-Control', 'public, max-age=300');
    return c.json(OidcService.getJwks());
  }

  public static async userinfo(c: Context) {
    const user = c.get('user') as { userId?: string } | undefined;
    if (!user?.userId) {
      return c.json({ error: 'invalid_token', error_description: 'Authentication required.' }, 401);
    }
    const info = await OidcService.getUserInfo(user.userId);
    if (!info) {
      return c.json({ error: 'invalid_token', error_description: 'User not found.' }, 401);
    }
    return c.json(info);
  }

  public static async logout(c: Context) {
    c.header('Cache-Control', 'no-store');
    const accessToken = readAccessToken(c);
    if (accessToken) {
      try {
        const payload = CryptoEngine.verifyAccessTokenAllowExpired(accessToken);
        // Session-less tokens (e.g. 2FA challenges) must not mass-revoke:
        // only a bound session may sign its own device out here. The refresh
        // cookie path below still revokes the real session.
        if (payload.sessionId) {
          await AuthService.logout(payload.userId, payload.sessionId);
        }
      } catch {
        // ignore invalid/expired token on logout
      }
    }

    const cookie = c.req.header('cookie') || '';
    const m = cookie.match(/(?:^|;\s*)nasven_refresh_token=([^;]+)/);
    let refreshToken: string | null = null;
    if (m) {
      try {
        refreshToken = decodeURIComponent(m[1].trim());
      } catch {
        refreshToken = null;
      }
    }
    if (refreshToken) {
      await AuthService.logoutByRefreshToken(refreshToken).catch(() => {});
    }

    clearSsoCookies(c);
    const postLogout = c.req.query('post_logout_redirect_uri');
    if (postLogout) {
      const safe = await isAllowedPostLogoutUri(postLogout);
      if (safe) return c.redirect(safe, 302);
    }
    return c.json({ success: true, message: 'Signed out from NASVEN OpenID Connect session.' });
  }
}
