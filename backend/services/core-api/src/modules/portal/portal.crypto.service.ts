/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Credential Vault Crypto (Rule 16 §3)
 *
 * Application-level AES-256-GCM for every client credential that the portal
 * holds on a client's behalf. The master key never leaves the root-owned VPS
 * .env; each row carries its own IV and a key_version so a rotation never
 * requires a plaintext window.
 *
 * Rules enforced here:
 *  - Rule 07: no default key in production, no ciphertext in logs.
 *  - Rule 16 §3: per-row IV, key_version, one-command rotation.
 */

import crypto from 'node:crypto';
import { env } from '../../core/config/env';

/** What we persist in portal_connections: ciphertext, IV and the key generation. */
export interface EncryptedSecret {
  secretCiphertext: string;
  secretIv: string;
  keyVersion: number;
}

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12; // GCM standard nonce length
const TAG_BYTES = 16;

/**
 * Normalises a configured key into exactly 32 bytes.
 * A 64-char hex key (openssl rand -hex 32) is used as-is; anything else is
 * hashed so a misconfigured dev key still yields a valid AES-256 key length.
 * Production strength is enforced by env.resolveSecret, not here.
 */
function toKeyMaterial(raw: string): Buffer {
  const trimmed = (raw || '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }
  return crypto.createHash('sha256').update(trimmed).digest();
}

export class PortalCryptoService {
  /** Current key generation, stored on every new row. */
  public static currentKeyVersion(): number {
    return env.PORTAL_ENCRYPTION_KEY_VERSION;
  }

  /** True when a master key is configured at all (never exposes the value). */
  public static isConfigured(): boolean {
    return (process.env.PORTAL_ENCRYPTION_KEY || '').trim().length > 0;
  }

  /**
   * Encrypts a credential. Returns the three columns the table stores.
   * The caller writes them; nothing is logged here.
   */
  public static encrypt(plaintext: string): EncryptedSecret {
    if (typeof plaintext !== 'string' || plaintext.length === 0) {
      throw new Error('[PORTAL-CRYPTO] Refusing to encrypt an empty credential');
    }
    const keyVersion = this.currentKeyVersion();
    const key = toKeyMaterial(env.PORTAL_ENCRYPTION_KEY);
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return {
      // tag is stored with the ciphertext: 16-byte tag + payload, base64
      secretCiphertext: Buffer.concat([tag, encrypted]).toString('base64'),
      secretIv: iv.toString('base64'),
      keyVersion,
    };
  }

  /**
   * Decrypts a stored credential. `keyVersion` older than the current one is
   * read with PORTAL_ENCRYPTION_KEY_PREVIOUS, which is how a rotation lands
   * without downtime.
   */
  public static decrypt(
    secretCiphertext: string,
    secretIv: string,
    keyVersion: number
  ): string {
    const current = this.currentKeyVersion();
    const previousKey = (env.PORTAL_ENCRYPTION_KEY_PREVIOUS || '').trim();

    let raw: string;
    if (keyVersion === current) {
      raw = env.PORTAL_ENCRYPTION_KEY;
    } else if (keyVersion === current - 1 && previousKey) {
      raw = previousKey;
    } else {
      throw new Error(
        `[PORTAL-CRYPTO] No key available for key_version ${keyVersion}. ` +
          'Set PORTAL_ENCRYPTION_KEY_PREVIOUS before rotating.'
      );
    }

    const payload = Buffer.from(secretCiphertext, 'base64');
    if (payload.length <= TAG_BYTES) {
      throw new Error('[PORTAL-CRYPTO] Ciphertext is truncated');
    }
    const tag = payload.subarray(0, TAG_BYTES);
    const body = payload.subarray(TAG_BYTES);

    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      toKeyMaterial(raw),
      Buffer.from(secretIv, 'base64')
    );
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  }

  /**
   * Safe stand-in for API responses and audit metadata: never the secret,
   * only proof that one exists and how it was stored.
   */
  public static describeStoredSecret(keyVersion: number): {
    stored: true;
    keyVersion: number;
    algorithm: string;
  } {
    return { stored: true, keyVersion, algorithm: 'aes-256-gcm' };
  }
}
