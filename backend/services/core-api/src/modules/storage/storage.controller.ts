/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Controller & Dual-Zone Media Proxy
 * 100% In-Built Local VPS Storage: Public Assets vs Auth-Restricted Private Vault
 */

import { Context } from 'hono';
import { storageAdapter } from '../../core/adapters/storage.adapter';
import { db } from '../../core/db/pool';
import { PublicBucketNotConfiguredError } from '../../core/adapters/storage/errors';
import { canAccessPrivateRecord } from './storage.access';
import { isUuid } from '../../core/mesh/contact-resolver';
import { sniffMimeType, contentDispositionFor } from './mime-sniff';
import { privateReadRedirect } from './storage.presign';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

export class StorageController {
  /**
   * Uploads file to In-Built VPS Storage Vault (Public or Private).
   */
  public static async upload(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const uploadedBy = user?.userId;

      const body = await c.req.parseBody();
      const file = body['file'];
      const isPublic = String(body['isPublic']) === 'true';

      if (!file || typeof file === 'string') {
        return c.json(
          { success: false, error: { code: 'FILE_REQUIRED', message: 'Binary file is required' } },
          400
        );
      }

      const fileObj = file as File;
      if (fileObj.size > MAX_UPLOAD_BYTES) {
        return c.json(
          { success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'File size exceeds 25 MB limit' } },
          413
        );
      }
      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      // Store the sniffed type, not the client-declared one (audit 2026-12-13).
      const storedMimeType = sniffMimeType(buffer);

      const uploadResult = await storageAdapter.saveFile(
        buffer,
        fileObj.name || 'unnamed_upload',
        orgId,
        isPublic
      );

      const res = await db.query(
        `INSERT INTO media_files (org_id, uploaded_by, file_name, file_size, mime_type, storage_driver, storage_key, is_public)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, org_id, file_name, file_size, mime_type, storage_driver, storage_key, is_public, created_at`,
        [
          orgId,
          uploadedBy,
          fileObj.name || 'unnamed_upload',
          uploadResult.sizeBytes,
          storedMimeType,
          uploadResult.driver,
          uploadResult.storageKey,
          isPublic,
        ]
      );

      const saved = res.rows[0];
      const urlPath = isPublic
        ? `/api/v1/storage/public/${saved.id}`
        : `/api/v1/storage/files/${saved.id}`;
      const directUrl = isPublic
        ? storageAdapter.getPublicUrl(uploadResult.storageKey)
        : null;

      return c.json(
        {
          success: true,
          data: {
            ...saved,
            isPublic,
            url: directUrl || urlPath,
            accessType: isPublic ? 'PUBLIC_STREAM' : 'AUTH_RESTRICTED_VAULT',
          },
        },
        201
      );
    } catch (error) {
      if (error instanceof PublicBucketNotConfiguredError) {
        return c.json(
          { success: false, error: { code: 'PUBLIC_STORAGE_UNAVAILABLE', message: 'Public file storage is not configured' } },
          503
        );
      }
      return c.json({ success: false, error: { code: 'UPLOAD_FAILED', message: 'Upload failed' } }, 500);
    }
  }

  /**
   * Public Media Stream - No Auth Required (Course Thumbnails, Avatars, Brand Assets)
   */
  public static async getPublicFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    if (!fileId || /[/\\]|\.\.|\0/.test(fileId)) {
      return c.json({ success: false, error: { code: 'INVALID_FILE_ID', message: 'Invalid file identifier' } }, 400);
    }

    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId);
      const res = isUuid
        ? await db.query('SELECT * FROM media_files WHERE id = $1', [fileId])
        : await db.query('SELECT * FROM media_files WHERE file_name = $1 AND is_public = true LIMIT 1', [fileId]);

      let record = res.rows[0];

      // Fallback: check if public file exists on disk directly
      if (!record) {
        const potentialKeys = [`public/astrology_reports/${fileId}`, `public/${fileId}`];
        for (const key of potentialKeys) {
          try {
            const buffer = await storageAdapter.getFile(key);
            const mimeType = fileId.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
            c.header('Content-Type', mimeType);
            c.header('X-Content-Type-Options', 'nosniff');
            c.header('Content-Disposition', contentDispositionFor(mimeType, fileId));
            c.header('Content-Length', buffer.length.toString());
            c.header('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
            return c.body(new Uint8Array(buffer));
          } catch {
            // continue checking
          }
        }
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }

      if (!record.is_public) {
        return c.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'This file is private. Authorization token required.' } },
          403
        );
      }

      // R2 public bucket: let the CDN serve the bytes instead of the VPS.
      const directUrl =
        record.storage_driver === 'cloudflare_r2'
          ? storageAdapter.getPublicUrl(record.storage_key)
          : null;
      if (directUrl) return c.redirect(directUrl, 302);

      const buffer = await storageAdapter.getFile(record.storage_key);

      c.header('Content-Type', record.mime_type);
      c.header('X-Content-Type-Options', 'nosniff');
      c.header('Content-Disposition', contentDispositionFor(record.mime_type, record.file_name));
      c.header('Content-Length', buffer.length.toString());
      c.header('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return c.body(new Uint8Array(buffer));
    } catch {
      return c.json({ success: false, error: { code: 'STREAM_FAILED', message: 'Failed to stream file' } }, 500);
    }
  }

  /**
   * Private Media Stream - Strictly Auth Protected (Invoices, Submissions, Confidential Files)
   */
  public static async getPrivateFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const user = c.get('user');

    try {
      if (!isUuid(fileId)) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }
      const res = await db.query(
        'SELECT * FROM media_files WHERE id = $1',
        [fileId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }

      const record = res.rows[0];

      // Multi-tenant isolation plus owner check: same org is not enough.
      if (!record.is_public && !(await canAccessPrivateRecord(user, record))) {
        return c.json(
          { success: false, error: { code: 'UNAUTHORIZED_ACCESS', message: 'Access denied to organization vault file.' } },
          403
        );
      }

      const disposition = contentDispositionFor(record.mime_type, record.file_name);
      const redirect = privateReadRedirect(c, record, disposition); // R2: never proxy
      if (redirect) return redirect;

      const buffer = await storageAdapter.getFile(record.storage_key);

      c.header('Content-Type', record.mime_type);
      c.header('X-Content-Type-Options', 'nosniff');
      c.header('Content-Disposition', disposition);
      c.header('Content-Length', buffer.length.toString());
      c.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
      return c.body(new Uint8Array(buffer));
    } catch {
      return c.json({ success: false, error: { code: 'STREAM_FAILED', message: 'Failed to stream file' } }, 500);
    }
  }

  /**
   * Deletes a file from both In-Built VPS vault and database registry.
   */
  public static async deleteFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const user = c.get('user');

    try {
      if (!isUuid(fileId)) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }
      const res = await db.query(
        'SELECT * FROM media_files WHERE id = $1',
        [fileId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }

      const record = res.rows[0];
      if (!(await canAccessPrivateRecord(user, record))) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED_ACCESS', message: 'Access denied.' } }, 403);
      }

      await storageAdapter.deleteFile(record.storage_key);
      await db.query('DELETE FROM media_files WHERE id = $1', [fileId]);

      return c.json({ success: true, message: 'File deleted from VPS vault and registry successfully' });
    } catch {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: 'Failed to delete file' } }, 500);
    }
  }
}
