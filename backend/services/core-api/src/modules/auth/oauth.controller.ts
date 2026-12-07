/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 authorize & token endpoints.
 *
 * The unauthenticated browser is sent to the account console with `return_to`
 * pointing back at the full authorize URL, so state, PKCE and scope survive the
 * login round-trip. An invalid client or unregistered redirect URI never
 * redirects: it is refused as JSON, which is what stops this endpoint from
 * becoming an open redirect.
 */

import { Context } from 'hono';
import { CryptoEngine } from '../../core/security/crypto';
import { checkUserSession } from '../../middlewares/session-guard';
import { readAccessToken } from '../../middlewares/auth.middleware';
import { extractClientContext } from '../../core/security/client-context';
import { env } from '../../core/config/env';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { OAuthError, oauthErrorBody } from './oauth.errors';
import { OAuthAuthorizeService } from './oauth-authorize.service';
import { OAuthTokenService } from './oauth-token.service';
import { withQuery } from './oauth.shared';

async function verifiedUserId(c: Context): Promise<string | null> {
  const token = readAccessToken(c);
  if (!token) return null;
  try {
    const payload = CryptoEngine.verifyAccessToken(token);
    const session = await checkUserSession(payload);
    return session.ok ? payload.userId : null;
  } catch {
    // Missing, expired, forged or revoked: all mean "log in again".
    return null;
  }
}

function loginUrl(c: Context): string {
  const login = new URL(env.ACCOUNT_LOGIN_URL);
  login.searchParams.set('client_id', c.req.query('client_id') || '');
  login.searchParams.set('redirect_uri', c.req.query('redirect_uri') || '');
  login.searchParams.set('return_to', new URL(c.req.url).toString());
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
    return ((await c.req.json()) as Record<string, any>) || {};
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
        codeChallenge: c.req.query('code_challenge'),
        codeChallengeMethod: c.req.query('code_challenge_method'),
      });
    } catch (err) {
      return failure(c, err);
    }

    const userId = await verifiedUserId(c);
    if (!userId) return c.redirect(loginUrl(c), 302);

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
          clientId: body.client_id ?? body.clientId,
          clientSecret: body.client_secret ?? body.clientSecret,
          redirectUri: body.redirect_uri ?? body.redirectUri,
          codeVerifier: body.code_verifier ?? body.codeVerifier,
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
