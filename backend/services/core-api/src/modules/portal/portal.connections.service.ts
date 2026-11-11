/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Connection Vault Service (Rule 16 §3, Rule 09 §5)
 *
 * Every credential write goes through PortalCryptoService. Reads return the
 * public projection only; the plaintext secret is reachable through
 * `revealSecret()` for a provider call and is never serialised.
 */

import { db } from '../../core/db/pool';
import { PortalCryptoService } from './portal.crypto.service';
import {
  PortalConnectionRow,
  PortalProvider,
  PortalConnectionPublic,
  toPublicConnection,
} from './portal.types';

export interface ConnectInput {
  orgId: string;
  provider: PortalProvider;
  externalId: string | null;
  scopes: string[];
  /** Plaintext credential; encrypted before it touches the table. */
  secret: string;
  expiresAt?: string | null;
}

const SELECT_COLUMNS = `id, org_id, provider, external_id, scopes, secret_ciphertext,
  secret_iv, key_version, status, last_verified_at, expires_at, created_at, updated_at`;

export class PortalConnectionsService {
  /** All connections of one client organization, newest first (bounded, Rule 10 §1.3). */
  public static async listByOrg(orgId: string, limit = 50): Promise<PortalConnectionPublic[]> {
    const bounded = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const res = await db.query<PortalConnectionRow>(
      `SELECT ${SELECT_COLUMNS} FROM portal_connections
       WHERE org_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [orgId, bounded]
    );
    return res.rows.map(toPublicConnection);
  }

  /** One connection, public shape, or null. */
  public static async getByProvider(
    orgId: string,
    provider: PortalProvider
  ): Promise<PortalConnectionPublic | null> {
    const res = await db.query<PortalConnectionRow>(
      `SELECT ${SELECT_COLUMNS} FROM portal_connections
       WHERE org_id = $1 AND provider = $2`,
      [orgId, provider]
    );
    return res.rows.length ? toPublicConnection(res.rows[0]) : null;
  }

  /**
   * Creates or replaces the connection for (org, provider).
   * A reconnect re-encrypts with the current key generation — that is also how
   * a rotated credential lands.
   */
  public static async connect(input: ConnectInput): Promise<PortalConnectionPublic> {
    const encrypted = PortalCryptoService.encrypt(input.secret);
    const res = await db.query<PortalConnectionRow>(
      `INSERT INTO portal_connections
         (org_id, provider, external_id, scopes, secret_ciphertext, secret_iv, key_version,
          status, last_verified_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE', CURRENT_TIMESTAMP, $8)
       ON CONFLICT (org_id, provider) DO UPDATE SET
         external_id = EXCLUDED.external_id,
         scopes = EXCLUDED.scopes,
         secret_ciphertext = EXCLUDED.secret_ciphertext,
         secret_iv = EXCLUDED.secret_iv,
         key_version = EXCLUDED.key_version,
         status = 'ACTIVE',
         last_verified_at = CURRENT_TIMESTAMP,
         expires_at = EXCLUDED.expires_at,
         updated_at = CURRENT_TIMESTAMP
       RETURNING ${SELECT_COLUMNS}`,
      [
        input.orgId,
        input.provider,
        input.externalId,
        input.scopes,
        encrypted.secretCiphertext,
        encrypted.secretIv,
        encrypted.keyVersion,
        input.expiresAt ?? null,
      ]
    );
    return toPublicConnection(res.rows[0]);
  }

  /**
   * Decrypts a credential for an outbound provider call.
   * Internal only: no controller may return this value.
   */
  public static async revealSecret(orgId: string, provider: PortalProvider): Promise<string> {
    const res = await db.query<PortalConnectionRow>(
      `SELECT ${SELECT_COLUMNS} FROM portal_connections
       WHERE org_id = $1 AND provider = $2 AND status = 'ACTIVE'`,
      [orgId, provider]
    );
    if (!res.rows.length) {
      throw new Error(`[PORTAL] No active ${provider} connection for this organization`);
    }
    const row = res.rows[0];
    return PortalCryptoService.decrypt(row.secret_ciphertext, row.secret_iv, row.key_version);
  }

  /** Records a successful verification without touching the credential. */
  public static async markVerified(
    orgId: string,
    provider: PortalProvider,
    expiresAt?: string | null
  ): Promise<PortalConnectionPublic | null> {
    const res = await db.query<PortalConnectionRow>(
      `UPDATE portal_connections
       SET last_verified_at = CURRENT_TIMESTAMP,
           expires_at = COALESCE($3, expires_at),
           status = 'ACTIVE',
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND provider = $2
       RETURNING ${SELECT_COLUMNS}`,
      [orgId, provider, expiresAt ?? null]
    );
    return res.rows.length ? toPublicConnection(res.rows[0]) : null;
  }

  /**
   * Revokes a connection by overwriting its ciphertext with fresh random bytes
   * (cryptographic shredding, Rule 16 §4). The audit trail keeps the event, the
   * secret is gone.
   */
  public static async revoke(
    orgId: string,
    provider: PortalProvider
  ): Promise<PortalConnectionPublic | null> {
    const shred = PortalCryptoService.encrypt(`revoked:${Date.now()}`);
    const res = await db.query<PortalConnectionRow>(
      `UPDATE portal_connections
       SET secret_ciphertext = $3,
           secret_iv = $4,
           key_version = $5,
           external_id = NULL,
           scopes = '{}',
           status = 'REVOKED',
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND provider = $2
       RETURNING ${SELECT_COLUMNS}`,
      [orgId, provider, shred.secretCiphertext, shred.secretIv, shred.keyVersion]
    );
    return res.rows.length ? toPublicConnection(res.rows[0]) : null;
  }
}
