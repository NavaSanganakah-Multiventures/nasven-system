/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * API Key Management Service (Direct PostgreSQL Pool)
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import crypto from 'crypto';
import { db } from '../../core/db/pool';
import type {
  ApiKeyRecord,
  CreateApiKeyInput,
  CreateApiKeyResult,
} from './integrations.types';

export class ApiKeysService {
  /**
   * Hashes an API key using SHA-256 for secure storage & verification.
   */
  public static hashKey(rawKey: string): string {
    return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
  }

  /**
   * Lists all API keys for an organization (hiding hash values).
   */
  public static async listKeys(orgId: string): Promise<Omit<ApiKeyRecord, 'key_hash'>[]> {
    const res = await db.query(
      `SELECT id, org_id, name, key_prefix, scopes, is_active, last_used_at, expires_at, created_by, created_at
       FROM organization_api_keys
       WHERE org_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [orgId]
    );
    return res.rows;
  }

  /**
   * Generates a new scoped API key with SHA-256 hash.
   * The raw API key is returned ONLY once upon creation.
   */
  public static async createKey(
    orgId: string,
    userId: string | null,
    input: CreateApiKeyInput
  ): Promise<CreateApiKeyResult> {
    const randomHex = crypto.randomBytes(24).toString('hex');
    const rawKey = `nas_live_${randomHex}`;
    const keyPrefix = `${rawKey.slice(0, 14)}...`;
    const keyHash = this.hashKey(rawKey);

    const scopes = input.scopes && input.scopes.length > 0 ? input.scopes : ['crm:read', 'books:read'];

    let expiresAt: Date | null = null;
    if (input.expiresInDays && input.expiresInDays > 0) {
      expiresAt = new Date(Date.now() + input.expiresInDays * 864e5);
    }

    const res = await db.query(
      `INSERT INTO organization_api_keys (
        org_id, name, key_prefix, key_hash, scopes, is_active, expires_at, created_by
      ) VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7)
      RETURNING id, org_id, name, key_prefix, scopes, is_active, last_used_at, expires_at, created_by, created_at`,
      [orgId, input.name.trim(), keyPrefix, keyHash, JSON.stringify(scopes), expiresAt, userId]
    );

    return {
      apiKey: rawKey,
      record: res.rows[0] as ApiKeyRecord,
    };
  }

  /**
   * Revokes an existing API key immediately.
   */
  public static async revokeKey(orgId: string, keyId: string): Promise<boolean> {
    const res = await db.query(
      `UPDATE organization_api_keys
       SET is_active = FALSE
       WHERE org_id = $1 AND id = $2
       RETURNING id`,
      [orgId, keyId]
    );
    return res.rows.length > 0;
  }

  /**
   * Deletes an API key record permanently.
   */
  public static async deleteKey(orgId: string, keyId: string): Promise<boolean> {
    const res = await db.query(
      `DELETE FROM organization_api_keys
       WHERE org_id = $1 AND id = $2
       RETURNING id`,
      [orgId, keyId]
    );
    return res.rows.length > 0;
  }

  /**
   * Verifies an incoming API key and updates last_used_at.
   */
  public static async verifyKey(
    rawKey: string
  ): Promise<{ valid: boolean; record?: ApiKeyRecord; reason?: string }> {
    if (!rawKey || !rawKey.startsWith('nas_')) {
      return { valid: false, reason: 'INVALID_FORMAT' };
    }

    const hash = this.hashKey(rawKey);
    const res = await db.query(
      `SELECT * FROM organization_api_keys
       WHERE key_hash = $1`,
      [hash]
    );

    if (res.rows.length === 0) {
      return { valid: false, reason: 'KEY_NOT_FOUND' };
    }

    const record = res.rows[0] as ApiKeyRecord;
    if (!record.is_active) {
      return { valid: false, reason: 'KEY_REVOKED' };
    }

    if (record.expires_at && new Date(record.expires_at).getTime() < Date.now()) {
      return { valid: false, reason: 'KEY_EXPIRED' };
    }

    // Touch last_used_at asynchronously
    db.query(
      `UPDATE organization_api_keys SET last_used_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [record.id]
    ).catch(() => {});

    return { valid: true, record };
  }
}

