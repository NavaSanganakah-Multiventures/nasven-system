/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Private read without proxying bytes (Rule 18 §2.1).
 *
 * Called only after the owner check has passed. With the R2 driver the client
 * is sent to the object instead of the API fetching it:
 *  - `is_public` record in the public zone: the permanent public URL (302).
 *  - otherwise a presigned GET on the private bucket, at most 5 minutes (302,
 *    or `200 {url, expires_at}` with `?redirect=0`).
 * Returns null for the local vault, which keeps streaming through the API.
 * The presigned URL is a bearer credential and is never logged.
 */

import type { Context } from 'hono';
import { storageAdapter } from '../../core/adapters/storage.adapter';
import { PublicBucketNotConfiguredError } from '../../core/adapters/storage/errors';

export function privateReadRedirect(
  c: Context,
  record: { is_public?: boolean; storage_key: string; mime_type: string },
  contentDisposition: string
): Response | null {
  const publicUrl = record.is_public ? storageAdapter.getPublicUrl(record.storage_key) : null;
  if (publicUrl) return c.redirect(publicUrl, 302);

  let signed;
  try {
    signed = storageAdapter.presignGet(record.storage_key, {
      contentDisposition,
      contentType: record.mime_type,
    });
  } catch (error) {
    // A public/ key with no public bucket fails closed like uploads; no internal detail.
    if (error instanceof PublicBucketNotConfiguredError) {
      return c.json(
        { success: false, error: { code: 'PUBLIC_STORAGE_UNAVAILABLE', message: 'Public file storage is not configured' } },
        503
      );
    }
    throw error;
  }
  if (!signed) return null;

  c.header('Cache-Control', 'private, no-store');
  c.header('Referrer-Policy', 'no-referrer');
  if (c.req.query('redirect') === '0') {
    return c.json({ success: true, data: { url: signed.url, expires_at: signed.expiresAt.toISOString() } });
  }
  return c.redirect(signed.url, 302);
}
