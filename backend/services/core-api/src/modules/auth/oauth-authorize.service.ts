/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 authorization request and code issuance.
 *
 * Everything that can be decided without a session is validated before the
 * browser is sent to the login console. Errors raised here carry the redirect
 * URI only when the client and that URI are already trusted, so the browser can
 * be returned to the client with `error=` instead of seeing bare JSON.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { OAuthError } from './oauth.errors';
import { OAuthClient, OAuthClientService } from './oauth-clients.service';
import {
  AUTHORIZATION_CODE_TTL_MS,
  MAX_STATE_LENGTH,
  parseScope,
  withQuery,
} from './oauth.shared';

export interface AuthorizeInput {
  responseType?: string;
  clientId?: string;
  redirectUri?: string;
  state?: string;
  scope?: string;
  nonce?: string;
  prompt?: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
}

export interface AuthorizeRequest {
  client: OAuthClient;
  redirectUri: string;
  scope: string;
  state?: string;
  nonce?: string;
  prompt?: 'login' | 'none';
  codeChallenge?: string;
  codeChallengeMethod?: string;
}

export class OAuthAuthorizeService {
  public static async parseAuthorize(input: AuthorizeInput): Promise<AuthorizeRequest> {
    const clientId = String(input.clientId || '').trim();
    if (!clientId) {
      throw new OAuthError('invalid_request', 'client_id is required.');
    }

    const client = await OAuthClientService.requireActive(clientId);
    const redirectUri = OAuthClientService.resolveRedirectUri(client, input.redirectUri);
    const state = typeof input.state === 'string' ? input.state.slice(0, MAX_STATE_LENGTH) : undefined;
    const rawNonce = typeof input.nonce === 'string' ? input.nonce.trim() : '';
    const nonce = rawNonce ? rawNonce.slice(0, 256) : undefined;
    const rawPrompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
    const prompt = rawPrompt === 'login' || rawPrompt === 'none' ? rawPrompt : undefined;

    if (input.responseType !== 'code') {
      throw new OAuthError(
        'unsupported_response_type',
        'Only response_type=code is supported.',
        400,
        redirectUri,
        state
      );
    }

    const scope = parseScope(input.scope, redirectUri, state);
    const codeChallenge = typeof input.codeChallenge === 'string' ? input.codeChallenge.trim() : '';
    const codeChallengeMethod =
      typeof input.codeChallengeMethod === 'string' ? input.codeChallengeMethod.trim() : '';

    if (codeChallenge) {
      if (codeChallengeMethod !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) {
        throw new OAuthError(
          'invalid_request',
          'code_challenge must be a S256 base64url value and code_challenge_method must be S256.',
          400,
          redirectUri,
          state
        );
      }
    } else if (client.is_public) {
      throw new OAuthError(
        'pkce_required',
        'Public clients must send code_challenge with code_challenge_method=S256.',
        400,
        redirectUri,
        state
      );
    }

    return {
      client,
      redirectUri,
      scope,
      state,
      nonce,
      prompt,
      codeChallenge: codeChallenge || undefined,
      codeChallengeMethod: codeChallenge ? 'S256' : undefined,
    };
  }

  /** Creates the single-use code and returns the client redirect URL. */
  public static async issueCode(userId: string, request: AuthorizeRequest): Promise<string> {
    const userRes = await db.query('SELECT id, is_verified FROM users WHERE id = $1', [userId]);
    const user = userRes.rows[0];
    if (!user || user.is_verified !== true) {
      throw new OAuthError(
        'access_denied',
        'This account must verify its email address before authorising a client.',
        403,
        request.redirectUri,
        request.state
      );
    }

    const rawCode = CryptoEngine.generateSecureToken(32);
    await db.query(
      `INSERT INTO oauth_authorization_codes
       (code_hash, client_id, user_id, redirect_uri, scope, nonce, code_challenge, code_challenge_method, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        CryptoEngine.sha256(rawCode),
        request.client.client_id,
        userId,
        request.redirectUri,
        request.scope,
        request.nonce || null,
        request.codeChallenge || null,
        request.codeChallengeMethod || null,
        new Date(Date.now() + AUTHORIZATION_CODE_TTL_MS),
      ]
    );

    return withQuery(request.redirectUri, { code: rawCode, state: request.state });
  }
}
