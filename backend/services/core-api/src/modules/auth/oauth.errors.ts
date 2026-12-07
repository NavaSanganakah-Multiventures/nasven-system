/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 error vocabulary.
 *
 * The authorize and token endpoints speak the OAuth error shape
 * (`{ error, error_description }`) rather than the NASVEN envelope, because
 * third-party clients parse it. `redirectUri` is only attached when the client
 * and redirect URI have already been validated; an invalid client or an
 * unregistered redirect URI must never produce a redirect (open-redirect).
 */

export type OAuthErrorCode =
  | 'invalid_request'
  | 'invalid_client'
  | 'invalid_grant'
  | 'unauthorized_client'
  | 'unsupported_response_type'
  | 'unsupported_grant_type'
  | 'invalid_scope'
  | 'invalid_redirect_uri'
  | 'pkce_required'
  | 'access_denied'
  | 'server_error';

export class OAuthError extends Error {
  constructor(
    public readonly code: OAuthErrorCode,
    message: string,
    public readonly status: 400 | 401 | 403 | 500 = 400,
    public readonly redirectUri?: string,
    public readonly state?: string
  ) {
    super(message);
    this.name = 'OAuthError';
  }
}

export function oauthErrorBody(err: OAuthError): {
  error: OAuthErrorCode;
  error_description: string;
} {
  return { error: err.code, error_description: err.message };
}
