/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * OAuth 2.0 client registry.
 *
 * A client is a first-party or vetted application that may ask NASVEN for a
 * user's identity. Redirect URIs are matched exactly, never by prefix, so a
 * registered `https://astrology.nasven.com/auth/callback` cannot be widened to
 * `https://astrology.nasven.com.evil.example/`. Public clients (browser and
 * mobile apps) carry no secret and must use PKCE; confidential clients compare
 * a hashed secret.
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import { CryptoEngine } from '../../core/security/crypto';
import { OAuthError } from './oauth.errors';

export const SUPPORTED_SCOPES = ['openid', 'profile', 'email'] as const;
export const DEFAULT_SCOPE = 'openid profile email';

export interface OAuthClient {
  id: string;
  client_id: string;
  client_secret_hash: string | null;
  name: string;
  redirect_uris: string[];
  is_public: boolean;
  is_active: boolean;
  created_at: string;
}

export interface CreateClientInput {
  name: string;
  redirectUris: string[];
  isPublic?: boolean;
}

export interface CreatedClient {
  clientId: string;
  clientSecret: string | null;
  name: string;
  redirectUris: string[];
  isPublic: boolean;
}

function loopbackHost(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname);
}

export class OAuthClientService {
  /** Validates a redirect URI at registration time and canonicalises it. */
  public static normalizeRedirectUri(raw: string): string {
    const value = String(raw || '').trim();
    if (!value || value.length > 512) {
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri must be a non-empty absolute URL.');
    }

    let url: URL;
    try {
      url = new URL(value);
    } catch {
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri must be an absolute URL.');
    }

    if (url.hash) {
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri must not contain a fragment.');
    }
    // Production redirects are HTTPS only. Plain HTTP is tolerated for loopback
    // development, which is the one place the OAuth native-app guidance allows it.
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopbackHost(url.hostname))) {
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri must use https (http is allowed only for localhost).');
    }
    return url.toString();
  }

  public static async requireActive(clientId: string): Promise<OAuthClient> {
    const res = await db.query(
      `SELECT * FROM oauth_clients WHERE client_id = $1 AND is_active = TRUE`,
      [clientId]
    );
    const client = res.rows[0] as OAuthClient | undefined;
    if (!client) {
      throw new OAuthError('invalid_client', 'Unknown or inactive client.');
    }
    return client;
  }

  /**
   * Returns the exact redirect URI the request may use. An omitted value is
   * accepted only when the client registered exactly one URI; anything else is
   * rejected before a code is created.
   */
  public static resolveRedirectUri(client: OAuthClient, requested: string | undefined): string {
    const registered = Array.isArray(client.redirect_uris) ? client.redirect_uris : [];
    const raw = String(requested || '').trim();

    if (!raw) {
      if (registered.length === 1) return registered[0];
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri is required for this client.');
    }
    if (!registered.includes(raw)) {
      throw new OAuthError('invalid_redirect_uri', 'redirect_uri is not registered for this client.');
    }
    return raw;
  }

  public static async create(input: CreateClientInput): Promise<CreatedClient> {
    const name = String(input.name || '').trim();
    if (name.length < 2 || name.length > 120) {
      throw new OAuthError('invalid_request', 'name must be between 2 and 120 characters.');
    }
    if (!Array.isArray(input.redirectUris) || input.redirectUris.length === 0) {
      throw new OAuthError('invalid_redirect_uri', 'At least one redirect URI is required.');
    }
    if (input.redirectUris.length > 10) {
      throw new OAuthError('invalid_redirect_uri', 'A client may register at most 10 redirect URIs.');
    }

    const redirectUris = Array.from(
      new Set(input.redirectUris.map((uri) => OAuthClientService.normalizeRedirectUri(uri)))
    );
    const isPublic = input.isPublic === true;
    const clientId = `nvs_${crypto.randomBytes(12).toString('hex')}`;
    const clientSecret = isPublic ? null : `nvs_sk_${crypto.randomBytes(32).toString('hex')}`;

    await db.query(
      `INSERT INTO oauth_clients (client_id, client_secret_hash, name, redirect_uris, is_public)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        clientId,
        clientSecret ? CryptoEngine.sha256(clientSecret) : null,
        name,
        redirectUris,
        isPublic,
      ]
    );

    return { clientId, clientSecret, name, redirectUris, isPublic };
  }

  public static async list(): Promise<Array<Omit<OAuthClient, 'client_secret_hash'>>> {
    // Rule 10 §1.3: every listing is bounded. Registered OAuth clients are an
    // operator-curated set, so a hard cap is safe and keeps the endpoint from
    // ever returning an open-ended result set.
    const res = await db.query(
      `SELECT client_id, name, redirect_uris, is_public, is_active, created_at
       FROM oauth_clients ORDER BY created_at DESC LIMIT 200`
    );
    return res.rows;
  }

  public static async deactivate(clientId: string): Promise<void> {
    const res = await db.query(
      `UPDATE oauth_clients SET is_active = FALSE WHERE client_id = $1 RETURNING client_id`,
      [clientId]
    );
    if (res.rowCount === 0) {
      throw new OAuthError('invalid_client', 'Unknown client.');
    }
  }
}
