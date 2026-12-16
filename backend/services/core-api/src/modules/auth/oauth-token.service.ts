/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 & OpenID Connect (OIDC) Token Exchange Service
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { sessionPolicy } from '../../core/security/session-policy';
import { logger, maskEmail, sanitizeLogError } from '../../core/observability/logger';
import { OAuthError } from './oauth.errors';
import { DEFAULT_SCOPE, OAuthClient, OAuthClientService } from './oauth-clients.service';
import { insertUserSession, resolveActiveMembership } from './org-resolution.helper';
import { SecurityAuditService } from './security-audit.service';
import { OidcService } from './oidc.service';
import { AuthService } from './auth.service';
import { parseScope, safeEqual, verifyPkce } from './oauth.shared';

export interface TokenInput {
  grantType?: string;
  code?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  codeVerifier?: string;
  scope?: string;
  issuer?: string;
}

export interface TokenResult {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  refresh_token: string;
  scope: string;
  id_token?: string;
}

async function authenticateClient(input: TokenInput): Promise<OAuthClient> {
  if (!input.clientId) throw new OAuthError('invalid_request', 'client_id is required.');
  const client = await OAuthClientService.requireActive(input.clientId);
  if (!client.is_public) {
    if (!input.clientSecret || !client.client_secret_hash) {
      throw new OAuthError('invalid_client', 'This client requires client_secret.', 401);
    }
    if (!safeEqual(CryptoEngine.sha256(input.clientSecret), client.client_secret_hash)) {
      throw new OAuthError('invalid_client', 'client_secret is incorrect.', 401);
    }
  } else if (input.clientSecret) {
    throw new OAuthError('invalid_client', 'Public clients must not send a secret; use PKCE.', 401);
  }
  return client;
}

function includesOpenId(scope: string): boolean {
  return scope.split(/\s+/).includes('openid');
}

export class OAuthTokenService {
  public static async exchange(
    input: TokenInput,
    clientContext: { ipAddress?: string; userAgent?: string }
  ): Promise<TokenResult> {
    if (input.grantType === 'refresh_token') {
      return OAuthTokenService.refreshGrant(input);
    }
    if (input.grantType !== 'authorization_code') {
      throw new OAuthError('unsupported_grant_type', 'Only authorization_code and refresh_token are supported.');
    }
    if (!input.code || !input.clientId || !input.redirectUri) {
      throw new OAuthError('invalid_request', 'code, client_id and redirect_uri are required.');
    }

    const client = await authenticateClient(input);
    const codeHash = CryptoEngine.sha256(input.code);
    const grantRes = await db.query(`SELECT * FROM oauth_authorization_codes WHERE code_hash = $1`, [codeHash]);
    const grant = grantRes.rows[0];
    if (!grant) throw new OAuthError('invalid_grant', 'The authorization code is invalid.');
    if (grant.client_id !== input.clientId) {
      throw new OAuthError('invalid_grant', 'The authorization code belongs to another client.');
    }
    if (grant.redirect_uri !== input.redirectUri) {
      throw new OAuthError('invalid_grant', 'redirect_uri does not match the authorization request.');
    }
    if (grant.consumed_at) throw new OAuthError('invalid_grant', 'The authorization code has already been used.');
    if (new Date(grant.expires_at).getTime() <= Date.now()) {
      throw new OAuthError('invalid_grant', 'The authorization code has expired.');
    }
    if (grant.code_challenge) {
      if (!verifyPkce(grant.code_challenge, grant.code_challenge_method || null, input.codeVerifier)) {
        throw new OAuthError('invalid_grant', 'code_verifier does not match the challenge.');
      }
    } else if (client.is_public) {
      throw new OAuthError('invalid_grant', 'Public clients must present a PKCE challenge.');
    }

    const claimed = await db.query(
      `UPDATE oauth_authorization_codes SET consumed_at = CURRENT_TIMESTAMP
       WHERE code_hash = $1 AND consumed_at IS NULL
       RETURNING user_id, scope, nonce`,
      [codeHash]
    );
    const claim = claimed.rows[0];
    if (!claim) throw new OAuthError('invalid_grant', 'The authorization code has already been used.');

    const userRes = await db.query('SELECT * FROM users WHERE id = $1', [claim.user_id]);
    const user = userRes.rows[0];
    if (!user || user.is_verified !== true) {
      throw new OAuthError('invalid_grant', 'The authorising account is no longer eligible.');
    }

    const active = await resolveActiveMembership(user.id, user.last_active_org_id || null);
    const rawRefreshToken = CryptoEngine.generateSecureToken(32);
    const sessionId = await insertUserSession(
      user.id,
      CryptoEngine.sha256(rawRefreshToken),
      // The session (and its refresh grant) follows the shared session policy;
      // the access token keeps the configured short TTL advertised below.
      new Date(Date.now() + sessionPolicy.refreshMs),
      clientContext,
      client.client_id
    );

    const accessToken = CryptoEngine.signAccessToken({
      userId: user.id,
      email: user.email,
      sessionId,
      orgId: active.orgId,
      role: active.role,
      permissions: active.permissions,
      isSuperAdmin: Boolean(user.is_superadmin),
    });

    const scope = claim.scope || DEFAULT_SCOPE;
    const result: TokenResult = {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: sessionPolicy.accessTtlSeconds,
      refresh_token: rawRefreshToken,
      scope,
    };

    if (includesOpenId(scope)) {
      result.id_token = OidcService.signIdToken({
        issuer: input.issuer || 'http://127.0.0.1:3000',
        clientId: client.client_id,
        userId: user.id,
        email: user.email,
        fullName: user.full_name,
        emailVerified: Boolean(user.is_verified),
        orgId: active.orgId,
        role: active.role,
        isSuperAdmin: Boolean(user.is_superadmin),
        accessToken,
        scope,
        nonce: claim.nonce || grant.nonce || null,
        authTime: grant.created_at ? Math.floor(new Date(grant.created_at).getTime() / 1000) : Math.floor(Date.now() / 1000),
      });
    }

    SecurityAuditService.recordEvent({
      userId: user.id,
      orgId: active.orgId,
      email: user.email,
      eventType: 'OAUTH_TOKEN_ISSUED',
      severity: 'INFO',
      ipAddress: clientContext.ipAddress,
      userAgent: clientContext.userAgent,
      metadata: { client_id: client.client_id, scope },
    }).catch((err) => {
      logger.warn('oauth.audit_failed', { email: maskEmail(user.email), error: sanitizeLogError(err) });
    });

    return result;
  }

  private static async refreshGrant(input: TokenInput): Promise<TokenResult> {
    if (!input.refreshToken) throw new OAuthError('invalid_request', 'refresh_token is required.');
    const client = await authenticateClient(input);
    const scope = parseScope(input.scope, client.redirect_uris?.[0] || 'https://account.nasven.com');
    let refreshed;
    try {
      refreshed = await AuthService.refreshAccessToken(input.refreshToken, false, client.client_id);
    } catch {
      throw new OAuthError('invalid_grant', 'The refresh token is invalid or expired.');
    }

    const decoded = CryptoEngine.verifyAccessToken(refreshed.accessToken);
    const info = await OidcService.getUserInfo(decoded.userId);
    const result: TokenResult = {
      access_token: refreshed.accessToken,
      token_type: 'Bearer',
      expires_in: sessionPolicy.accessTtlSeconds,
      refresh_token: refreshed.refreshToken || input.refreshToken,
      scope,
    };

    if (includesOpenId(scope) && info) {
      result.id_token = OidcService.signIdToken({
        issuer: input.issuer || 'http://127.0.0.1:3000',
        clientId: client.client_id,
        userId: decoded.userId,
        email: info.email,
        fullName: info.name,
        emailVerified: info.email_verified,
        orgId: info.org_id,
        role: info.role,
        isSuperAdmin: info.is_superadmin,
        accessToken: refreshed.accessToken,
        scope,
        authTime: refreshed.authTime,
      });
    }
    return result;
  }
}
