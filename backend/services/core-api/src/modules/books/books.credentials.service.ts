/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — GST API Credential Vault
 *
 * The credential belongs to the taxpayer, not to Nasven. A customer enables
 * API access on their IRP / GSP portal, then pastes the keys here. We encrypt
 * them at rest, use them only for that organisation, and never return a secret
 * to the browser.
 *
 * Encryption: AES-256-GCM with a dedicated key (CREDENTIAL_ENCRYPTION_KEY),
 * falling back to the JWT access secret so an existing install keeps working.
 * Rotating the JWT secret does not silently destroy stored credentials when
 * the dedicated key is set.
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

export type Provider = 'GSP' | 'IRP_DIRECT' | 'MANUAL';
export type Environment = 'SANDBOX' | 'PRODUCTION';

export interface SaveCredentialInput {
  provider?: Provider;
  providerName?: string;
  gstin: string;
  environment?: Environment;
  baseUrl?: string;
  clientId?: string;
  clientSecret?: string;
  username?: string;
  password?: string;
  createdBy?: string | null;
}

export interface PublicCredential {
  id: string;
  provider: string;
  providerName: string | null;
  gstin: string;
  environment: string;
  status: string;
  lastVerifiedAt: string | null;
  lastError: string | null;
  hasClientId: boolean;
  hasSecret: boolean;
  hasUsername: boolean;
}

function encryptionKey(): Buffer {
  const secret = process.env.CREDENTIAL_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET;
  return crypto.createHash('sha256').update(secret).digest();
}

function encrypt(plain: string | undefined | null): string | null {
  if (!plain) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  let out = cipher.update(plain, 'utf8', 'hex');
  out += cipher.final('hex');
  return `v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${out}`;
}

function decrypt(payload: string | null): string | null {
  if (!payload) return null;
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('CREDENTIAL_INVALID: unsupported ciphertext format');
  }
  const [, ivHex, tagHex, body] = parts;
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let out = decipher.update(body, 'hex', 'utf8');
  out += decipher.final('utf8');
  return out;
}

/** Stores or replaces the credential set for a GSTIN. Secrets never leave the server. */
export async function saveCredentials(
  orgId: string,
  input: SaveCredentialInput
): Promise<PublicCredential> {
  const gstin = String(input.gstin || '').trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(gstin)) {
    throw new Error('CREDENTIAL_INVALID: that does not look like a valid GSTIN');
  }
  const provider = (input.provider || 'GSP') as Provider;
  const environment = (input.environment || 'SANDBOX') as Environment;

  const hasAnySecret = Boolean(input.clientId || input.clientSecret || input.username || input.password);
  if (!hasAnySecret) {
    throw new Error('CREDENTIAL_INVALID: provide at least one credential field');
  }

  const res = await db.query(
    `INSERT INTO books_gst_credentials
       (org_id, provider, provider_name, gstin, environment, base_url,
        client_id_enc, client_secret_enc, username_enc, password_enc, status, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'PENDING',$11)
     ON CONFLICT (org_id, gstin, provider, environment) DO UPDATE
       SET provider_name = EXCLUDED.provider_name,
           base_url = EXCLUDED.base_url,
           client_id_enc = COALESCE(EXCLUDED.client_id_enc, books_gst_credentials.client_id_enc),
           client_secret_enc = COALESCE(EXCLUDED.client_secret_enc, books_gst_credentials.client_secret_enc),
           username_enc = COALESCE(EXCLUDED.username_enc, books_gst_credentials.username_enc),
           password_enc = COALESCE(EXCLUDED.password_enc, books_gst_credentials.password_enc),
           status = 'PENDING',
           last_error = NULL,
           updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      orgId,
      provider,
      input.providerName?.slice(0, 80) || null,
      gstin,
      environment,
      input.baseUrl?.slice(0, 300) || null,
      encrypt(input.clientId),
      encrypt(input.clientSecret),
      encrypt(input.username),
      encrypt(input.password),
      input.createdBy || null,
    ]
  );

  return toPublic(res.rows[0]);
}

function toPublic(row: any): PublicCredential {
  return {
    id: row.id,
    provider: row.provider,
    providerName: row.provider_name,
    gstin: row.gstin,
    environment: row.environment,
    status: row.status,
    lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : null,
    lastError: row.last_error,
    hasClientId: Boolean(row.client_id_enc),
    hasSecret: Boolean(row.client_secret_enc),
    hasUsername: Boolean(row.username_enc),
  };
}

/** Lists credentials with secrets masked — this is what the dashboard shows. */
export async function listCredentials(orgId: string): Promise<PublicCredential[]> {
  const res = await db.query(
    `SELECT * FROM books_gst_credentials WHERE org_id = $1 ORDER BY created_at DESC`,
    [orgId]
  );
  return res.rows.map(toPublic);
}

export async function deleteCredential(orgId: string, id: string): Promise<boolean> {
  const res = await db.query(
    `DELETE FROM books_gst_credentials WHERE org_id = $1 AND id::text = $2 RETURNING id`,
    [orgId, id]
  );
  return res.rows.length > 0;
}

/**
 * Returns the decrypted credential set for an organisation.
 * INTERNAL ONLY — never expose this through a route.
 */
export async function getDecryptedCredential(
  orgId: string,
  gstin?: string,
  environment: Environment = 'PRODUCTION'
): Promise<{
  provider: string;
  providerName: string | null;
  gstin: string;
  baseUrl: string | null;
  clientId: string | null;
  clientSecret: string | null;
  username: string | null;
  password: string | null;
} | null> {
  const params: any[] = [orgId, environment];
  let sql = `SELECT * FROM books_gst_credentials
              WHERE org_id = $1 AND environment = $2 AND status <> 'DISABLED'`;
  if (gstin) {
    params.push(gstin.toUpperCase());
    sql += ` AND gstin = $3`;
  }
  sql += ` ORDER BY updated_at DESC LIMIT 1`;

  const res = await db.query(sql, params);
  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  return {
    provider: row.provider,
    providerName: row.provider_name,
    gstin: row.gstin,
    baseUrl: row.base_url,
    clientId: decrypt(row.client_id_enc),
    clientSecret: decrypt(row.client_secret_enc),
    username: decrypt(row.username_enc),
    password: decrypt(row.password_enc),
  };
}

/**
 * Verifies a credential set by asking the provider for an auth token.
 * With no base URL configured we say so honestly instead of pretending.
 */
export async function testCredential(
  orgId: string,
  id: string
): Promise<{ ok: boolean; status: string; message: string }> {
  const res = await db.query(
    `SELECT * FROM books_gst_credentials WHERE org_id = $1 AND id::text = $2 LIMIT 1`,
    [orgId, id]
  );
  if (res.rows.length === 0) {
    return { ok: false, status: 'FAILED', message: 'Credential not found for this organisation.' };
  }
  const row = res.rows[0];
  const baseUrl = row.base_url || process.env.GSP_BASE_URL;

  if (!baseUrl) {
    await db.query(
      `UPDATE books_gst_credentials SET status = 'PENDING', last_error = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2`,
      ['No provider base URL configured yet.', row.id]
    );
    return {
      ok: false,
      status: 'PENDING',
      message: 'Provider base URL is not configured. Add it to finish the connection.',
    };
  }

  try {
    const response = await fetch(`${String(baseUrl).replace(/\/$/, '')}/authenticate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: decrypt(row.client_id_enc),
        client_secret: decrypt(row.client_secret_enc),
        username: decrypt(row.username_enc),
        password: decrypt(row.password_enc),
        gstin: row.gstin,
      }),
    });

    if (!response.ok) {
      const message = `Provider rejected the credentials (HTTP ${response.status}).`;
      await db.query(
        `UPDATE books_gst_credentials SET status = 'FAILED', last_error = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [message, row.id]
      );
      return { ok: false, status: 'FAILED', message };
    }

    await db.query(
      `UPDATE books_gst_credentials
          SET status = 'CONNECTED', last_verified_at = CURRENT_TIMESTAMP, last_error = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [row.id]
    );
    return { ok: true, status: 'CONNECTED', message: 'Connected to the GST provider.' };
  } catch (err: any) {
    const message = String(err?.message || 'network error').slice(0, 480);
    await db.query(
      `UPDATE books_gst_credentials SET status = 'FAILED', last_error = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [message, row.id]
    );
    return { ok: false, status: 'FAILED', message };
  }
}
