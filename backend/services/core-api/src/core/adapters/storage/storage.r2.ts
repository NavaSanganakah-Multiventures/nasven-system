/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage adapter — Cloudflare R2 over the S3-compatible API (Rule 18 §2)
 *
 * Used on the VPS when `STORAGE_DRIVER=r2`. The key layout is byte-for-byte the
 * same as the local vault and the Workers binding adapter, so media rows remain
 * valid when the deployment moves between disk, R2 and Workers.
 *
 * Two buckets, chosen by the key's zone prefix:
 *  - `public/...`  -> `R2_PUBLIC_BUCKET`, served from `R2_PUBLIC_BASE_URL`.
 *  - everything else -> `R2_BUCKET` (private, no public access). Reads go
 *    through a short-lived presigned GET; the API never proxies the bytes.
 * Without `R2_PUBLIC_BUCKET`, public keys fail closed (no silent fallback to
 * the private bucket) unless `R2_SINGLE_BUCKET_TRANSITIONAL=true` (VPS only).
 */

import { env } from '../../config/env';
import type { StorageAdapterContract, StorageUploadResult } from './index';
import { PublicBucketNotConfiguredError } from './errors';
import { presignR2GetUrl, r2ObjectUrl, sha256Hex, signR2Request } from './r2-signer';
import type { R2Credentials } from './r2-signer';

/** The bucket that owns a key. Exported for tests. */
export function bucketForKey(storageKey: string): string {
  if (!storageKey.startsWith('public/')) return env.R2_BUCKET;
  if (env.R2_PUBLIC_BUCKET) {
    if (env.R2_PUBLIC_BUCKET === env.R2_BUCKET) {
      throw new Error('[NASVEN-STORAGE] R2_PUBLIC_BUCKET must differ from R2_BUCKET');
    }
    return env.R2_PUBLIC_BUCKET;
  }
  if (env.R2_SINGLE_BUCKET_TRANSITIONAL) return env.R2_BUCKET;
  throw new PublicBucketNotConfiguredError();
}

function credentials(storageKey: string): R2Credentials {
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
    bucket: bucketForKey(storageKey),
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
    const zone = isPublic ? 'public' : 'private';
    const storageKey = `${zone}/${orgId}/${Date.now()}_${safeName(fileName)}`;
    const creds = credentials(storageKey);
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
    const creds = credentials(storageKey);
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
    const creds = credentials(storageKey);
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

  /**
   * Short-lived presigned GET for the object's own bucket (max 5 minutes).
   * The URL is a bearer credential and must never be logged.
   */
  public presignGet(
    storageKey: string,
    options: { contentDisposition?: string; contentType?: string; expiresSeconds?: number } = {}
  ): { url: string; expiresAt: Date } {
    return presignR2GetUrl({
      storageKey,
      credentials: credentials(storageKey),
      expiresSeconds: options.expiresSeconds,
      responseContentDisposition: options.contentDisposition,
      responseContentType: options.contentType,
    });
  }

  /** Direct CDN/R2 URL for public objects; null means "stream via API". */
  public getPublicUrl(storageKey: string): string | null {
    if (!storageKey.startsWith('public/')) return null;
    // Only a distinct public bucket is publicly readable; never link into the private one.
    if (!env.R2_PUBLIC_BUCKET || env.R2_PUBLIC_BUCKET === env.R2_BUCKET) return null;
    const base = env.R2_PUBLIC_BASE_URL.replace(/\/+$/, '');
    return base ? `${base}/${storageKey}` : null;
  }
}
