/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage adapter — Cloudflare R2 over the S3-compatible API (Rule 18 §2)
 *
 * Used on the VPS when `STORAGE_DRIVER=r2`. The key layout is byte-for-byte the
 * same as the local vault and the Workers binding adapter, so media rows remain
 * valid when the deployment moves between disk, R2 and Workers.
 *
 * Public objects can be served directly from `R2_PUBLIC_BASE_URL` (custom
 * domain or r2.dev). Private objects always stream through the authenticated
 * core API; no public URL is ever returned for the private zone.
 */

import { env } from '../../config/env';
import type { StorageAdapterContract, StorageUploadResult } from './index';
import { r2ObjectUrl, sha256Hex, signR2Request } from './r2-signer';
import type { R2Credentials } from './r2-signer';

function credentials(): R2Credentials {
  const missing: string[] = [];
  if (!env.R2_ACCOUNT_ID && !env.R2_ENDPOINT) {
    missing.push('R2_ACCOUNT_ID (or R2_ENDPOINT)');
  }
  if (!env.R2_ACCESS_KEY_ID) missing.push('R2_ACCESS_KEY_ID');
  if (!env.R2_SECRET_ACCESS_KEY) missing.push('R2_SECRET_ACCESS_KEY');
  if (!env.R2_BUCKET) missing.push('R2_BUCKET');
  if (missing.length > 0) {
    throw new Error(
      `[NASVEN-STORAGE] STORAGE_DRIVER=r2 requires: ${missing.join(', ')}`
    );
  }
  return {
    accountId: env.R2_ACCOUNT_ID,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    bucket: env.R2_BUCKET,
    endpoint: env.R2_ENDPOINT || undefined,
  };
}

function safeName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export class R2StorageAdapter implements StorageAdapterContract {
  public async saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic = false
  ): Promise<StorageUploadResult> {
    const creds = credentials();
    const zone = isPublic ? 'public' : 'private';
    const storageKey = `${zone}/${orgId}/${Date.now()}_${safeName(fileName)}`;
    const url = r2ObjectUrl(creds, storageKey);
    const payloadHash = sha256Hex(new Uint8Array(fileBuffer));

    const headers = signR2Request({
      method: 'PUT',
      storageKey,
      credentials: creds,
      payloadHash,
      extraHeaders: { 'content-type': 'application/octet-stream' },
    });

    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: new Uint8Array(fileBuffer),
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `[NASVEN-STORAGE] R2 upload failed (HTTP ${response.status}) for ${storageKey}: ${detail}`
      );
    }

    return {
      storageKey,
      driver: 'cloudflare_r2',
      sizeBytes: fileBuffer.length,
      isPublic,
    };
  }

  public async getFile(storageKey: string): Promise<Buffer> {
    const creds = credentials();
    const url = r2ObjectUrl(creds, storageKey);
    const headers = signR2Request({ method: 'GET', storageKey, credentials: creds });

    const response = await fetch(url, { method: 'GET', headers, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) {
      throw new Error(
        `[NASVEN-STORAGE] R2 read failed (HTTP ${response.status}) for ${storageKey}`
      );
    }
    return Buffer.from(await response.arrayBuffer());
  }

  public async deleteFile(storageKey: string): Promise<boolean> {
    const creds = credentials();
    const url = r2ObjectUrl(creds, storageKey);
    const headers = signR2Request({ method: 'DELETE', storageKey, credentials: creds });

    const response = await fetch(url, { method: 'DELETE', headers, signal: AbortSignal.timeout(15_000) });
    if (response.status === 404) return false;
    if (!response.ok) {
      throw new Error(
        `[NASVEN-STORAGE] R2 delete failed (HTTP ${response.status}) for ${storageKey}`
      );
    }
    return true;
  }

  /** Direct CDN/R2 URL for public objects; null means "stream via API". */
  public getPublicUrl(storageKey: string): string | null {
    if (!storageKey.startsWith('public/')) return null;
    const base = env.R2_PUBLIC_BASE_URL.replace(/\/+$/, '');
    return base ? `${base}/${storageKey}` : null;
  }
}
