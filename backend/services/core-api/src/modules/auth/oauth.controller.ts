/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 & OpenID Connect (OIDC) authorize & token endpoints.
 */

import { Context } from 'hono';
import { CryptoEngine } from '../../core/security/crypto';
import { checkUserSession } from '../../middlewares/session-guard';
import { readAccessToken } from '../../middlewares/auth.middleware';
import { appendSsoCookies } from '../../middlewares/sso-cookie.middleware';
import { extractClientContext } from '../../core/security/client-context';
import { env } from '../../core/config/env';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { AuthService } from './auth.service';
import { OAuthError, oauthErrorBody } from './oauth.errors';
import { OAuthAuthorizeService } from './oauth-authorize.service';
import { OAuthTokenService } from './oauth-token.service';
import { resolveOidcIssuer } from './oidc.service';
import { withQuery } from './oauth.shared';

function readCookie(c: Context, name: string): string | null {
  const cookie = c.req.header('cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  if (!match) return null;
  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim();
  }
}

async function verifiedUserId(c: Context, expectedClientId?: string): Promise<string | null> {
  const token = readAccessToken(c);
  if (token) {
    try {
      const payload = CryptoEngine.verifyAccessToken(token);
      const session = await checkUserSession(payload);
      if (session.ok) return payload.userId;
    } catch {
      // Access token expired/invalid — fall through to refresh cookie check.
    }
  }

  const refreshToken = readCookie(c, 'nasven_refresh_token');
  if (!refreshToken) return null;
  try {
    // Bind the fallback rotation to the authorizing client: another
    // client's session must not be rotated (or kept alive) by this request.
    const refreshed = await AuthService.refreshAccessToken(refreshToken, false, expectedClientId || null);
    const payload = CryptoEngine.verifyAccessToken(refreshed.accessToken);
    appendSsoCookies(c, refreshed.accessToken, refreshed.refreshToken);
    return payload.userId;
  } catch {
    return null;
  }
}

function loginUrl(c: Context, forceLogin = false): string {
  const login = new URL(env.ACCOUNT_LOGIN_URL);
  login.searchParams.set('client_id', c.req.query('client_id') || '');
  login.searchParams.set('redirect_uri', c.req.query('redirect_uri') || '');
  if (forceLogin) login.searchParams.set('prompt', 'login');
  const rawUrl = new URL(c.req.url);
  const returnUrl = new URL(`${rawUrl.pathname}${rawUrl.search}`, resolveOidcIssuer(c));
  // Drop prompt=login on return_to so completing login doesn't re-prompt endlessly.
  returnUrl.searchParams.delete('prompt');
  login.searchParams.set('return_to', returnUrl.toString());
  return login.toString();
}

function failure(c: Context, err: unknown) {
  if (err instanceof OAuthError) {
    if (err.redirectUri) {
      return c.redirect(
        withQuery(err.redirectUri, {
          error: err.code,
          error_description: err.message,
          state: err.state,
        }),
        302
      );
    }
    return c.json(oauthErrorBody(err), err.status);
  }
  logger.error('oauth.request_failed', { error: sanitizeLogError(err) });
  return c.json(
    { error: 'server_error', error_description: 'The authorization request failed.' },
    500
  );
}

async function readTokenBody(c: Context): Promise<Record<string, any>> {
  const contentType = c.req.header('content-type') || '';
  try {
    if (contentType.includes('application/x-www-form-urlencoded')) {
      return Object.fromEntries(new URLSearchParams(await c.req.text()));
    }
    return ((await c.req.json<Record<string, any>>()) as Record<string, any>) || {};
  } catch {
    return {};
  }
}

export class OAuthController {
  public static async authorize(c: Context) {
    let request;
    try {
      request = await OAuthAuthorizeService.parseAuthorize({
        responseType: c.req.query('response_type'),
        clientId: c.req.query('client_id'),
        redirectUri: c.req.query('redirect_uri'),
        state: c.req.query('state'),
        scope: c.req.query('scope'),
        nonce: c.req.query('nonce'),
        prompt: c.req.query('prompt'),
        codeChallenge: c.req.query('code_challenge'),
        codeChallengeMethod: c.req.query('code_challenge_method'),
      });
    } catch (err) {
      return failure(c, err);
    }

    if (request.prompt === 'login') {
      return c.redirect(loginUrl(c, true), 302);
    }

    const userId = await verifiedUserId(c, request.client.client_id);
    if (!userId) {
      if (request.prompt === 'none') {
        return c.redirect(
          withQuery(request.redirectUri, { error: 'login_required', state: request.state }),
          302
        );
      }
      return c.redirect(loginUrl(c), 302);
    }

    try {
      return c.redirect(await OAuthAuthorizeService.issueCode(userId, request), 302);
    } catch (err) {
      return failure(c, err);
    }
  }

  public static async token(c: Context) {
    const body = await readTokenBody(c);
    c.header('Cache-Control', 'no-store');
    c.header('Pragma', 'no-cache');

    try {
      const result = await OAuthTokenService.exchange(
        {
          grantType: body.grant_type ?? body.grantType,
          code: body.code,
          refreshToken: body.refresh_token ?? body.refreshToken,
          clientId: body.client_id ?? body.clientId,
          clientSecret: body.client_secret ?? body.clientSecret,
          redirectUri: body.redirect_uri ?? body.redirectUri,
          codeVerifier: body.code_verifier ?? body.codeVerifier,
          scope: body.scope,
          issuer: resolveOidcIssuer(c),
        },
        extractClientContext(c)
      );
      return c.json(result);
    } catch (err) {
      if (err instanceof OAuthError) {
        return c.json(oauthErrorBody(err), err.status);
      }
      logger.error('oauth.token_failed', { error: sanitizeLogError(err) });
      return c.json(
        { error: 'server_error', error_description: 'The token request failed.' },
        500
      );
    }
  }
}
