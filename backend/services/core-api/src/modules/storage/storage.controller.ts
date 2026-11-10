/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Controller & Dual-Zone Media Proxy
 * 100% In-Built Local VPS Storage: Public Assets vs Auth-Restricted Private Vault
 *
 * Hardening (security review H2 / M2 / M3):
 *  - Uploads are capped and restricted to a MIME/extension allowlist; the
 *    Content-Type is derived from the extension, never taken from the client.
 *  - The public stream always sends nosniff and forces a download for anything
 *    that is not a small image, so stored HTML/JS can never render on the API
 *    origin.
 *  - Private vault authorisation FAILS CLOSED (a token with no org, or a file
 *    row with no org, is refused) and deletion requires OWNER/ADMIN or the
 *    original uploader.
 */

import path from 'node:path';
import { Context } from 'hono';
import { storageAdapter } from '../../core/adapters/storage.adapter';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';

/** Extension -> canonical MIME type. Anything not listed is rejected. */
const ALLOWED_UPLOAD_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  pdf: 'application/pdf',
  csv: 'text/csv',
  txt: 'text/plain; charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
};

/** Only these are safe to render inline in a browser tab. */
const INLINE_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const SAFE_FILE_ID = /^[A-Za-z0-9._-]{1,200}$/;

function extensionOf(fileName: string): string {
  const ext = path.extname(fileName || '').replace('.', '').toLowerCase();
  return ext;
}

function safeName(fileName: string): string {
  return (fileName || 'unnamed_upload').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

/** Sends a stored file with a hardened header set. */
function streamFile(
  c: Context,
  buffer: Buffer,
  fileName: string,
  contentType: string,
  cacheControl: string
) {
  const inline = INLINE_IMAGE_TYPES.has(contentType);
  c.header('Content-Type', contentType);
  c.header(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(fileName)}"`
  );
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Content-Security-Policy', "default-src 'none'; sandbox");
  c.header('Content-Length', buffer.length.toString());
  c.header('Cache-Control', cacheControl);
  return c.body(new Uint8Array(buffer));
}

export class StorageController {
  /**
   * Uploads file to In-Built VPS Storage Vault (Public or Private).
   */
  public static async upload(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const uploadedBy = user?.userId;

      if (!uploadedBy) {
        return c.json(
          { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
          401
        );
      }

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
      const originalName = safeName(fileObj.name || 'unnamed_upload');
      const extension = extensionOf(originalName);
      const canonicalType = ALLOWED_UPLOAD_TYPES[extension];

      if (!canonicalType) {
        return c.json(
          {
            success: false,
            error: {
              code: 'UNSUPPORTED_FILE_TYPE',
              message: `File type .${extension || 'unknown'} is not allowed. Allowed: ${Object.keys(
                ALLOWED_UPLOAD_TYPES
              ).join(', ')}`,
            },
          },
          415
        );
      }

      if (fileObj.size > env.STORAGE_MAX_UPLOAD_BYTES) {
        return c.json(
          {
            success: false,
            error: {
              code: 'FILE_TOO_LARGE',
              message: `File exceeds the ${Math.floor(
                env.STORAGE_MAX_UPLOAD_BYTES / (1024 * 1024)
              )} MB limit`,
            },
          },
          413
        );
      }

      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Re-check the real size after reading the body (client size is advisory).
      if (buffer.length > env.STORAGE_MAX_UPLOAD_BYTES) {
        return c.json(
          { success: false, error: { code: 'FILE_TOO_LARGE', message: 'File exceeds the upload limit' } },
          413
        );
      }

      const uploadResult = await storageAdapter.saveFile(
        buffer,
        originalName,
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
          originalName,
          uploadResult.sizeBytes,
          canonicalType,
          uploadResult.driver,
          uploadResult.storageKey,
          isPublic,
        ]
      );

      const saved = res.rows[0];
      const urlPath = isPublic
        ? `/api/v1/storage/public/${saved.id}`
        : `/api/v1/storage/files/${saved.id}`;

      return c.json(
        {
          success: true,
          data: {
            ...saved,
            isPublic,
            url: urlPath,
            accessType: isPublic ? 'PUBLIC_STREAM' : 'AUTH_RESTRICTED_VAULT',
          },
        },
        201
      );
    } catch (err: any) {
      console.error('[STORAGE-UPLOAD-ERROR]', err);
      return c.json(
        { success: false, error: { code: 'UPLOAD_FAILED', message: 'File upload failed' } },
        500
      );
    }
  }

  /**
   * Public Media Stream - No Auth Required (Course Thumbnails, Avatars, Brand Assets)
   */
  public static async getPublicFile(c: Context) {
    const fileId = c.req.param('file_id') || '';

    try {
      if (!SAFE_FILE_ID.test(fileId)) {
        return c.json({ success: false, error: { code: 'INVALID_FILE_ID', message: 'File not found' } }, 404);
      }

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId);
      const res = isUuid
        ? await db.query('SELECT * FROM media_files WHERE id = $1', [fileId])
        : await db.query('SELECT * FROM media_files WHERE file_name = $1 AND is_public = true LIMIT 1', [fileId]);

      const record = res.rows[0];

      // Fallback: check if a public file exists on disk directly.
      // The adapter refuses traversal and anything outside the public zone.
      if (!record) {
        const potentialKeys = [`public/astrology_reports/${fileId}`, `public/${fileId}`];
        for (const key of potentialKeys) {
          try {
            const buffer = await storageAdapter.getPublicFile(key);
            const ext = extensionOf(fileId);
            const contentType = ALLOWED_UPLOAD_TYPES[ext] || 'application/octet-stream';
            return streamFile(
              c,
              buffer,
              fileId,
              contentType,
              'public, max-age=86400, stale-while-revalidate=604800'
            );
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

      const buffer = await storageAdapter.getPublicFile(record.storage_key);
      const ext = extensionOf(record.file_name || record.storage_key);
      const contentType = ALLOWED_UPLOAD_TYPES[ext] || 'application/octet-stream';

      return streamFile(
        c,
        buffer,
        record.file_name,
        contentType,
        'public, max-age=86400, stale-while-revalidate=604800'
      );
    } catch (err: any) {
      console.error('[STORAGE-PUBLIC-STREAM-ERROR]', err);
      return c.json({ success: false, error: { code: 'STREAM_FAILED', message: 'File could not be streamed' } }, 500);
    }
  }

  /**
   * Private Media Stream - Strictly Auth Protected (Invoices, Submissions, Confidential Files)
   */
  public static async getPrivateFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const user = c.get('user');

    try {
      if (!user) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
      }

      const res = await db.query('SELECT * FROM media_files WHERE id = $1', [fileId]);

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }

      const record = res.rows[0];

      // Multi-tenant isolation, fail closed (review M3): a missing org on
      // either side is a denial, never a pass.
      if (!user.isSuperAdmin) {
        if (!record.org_id || !user.orgId || record.org_id !== user.orgId) {
          return c.json(
            { success: false, error: { code: 'UNAUTHORIZED_ACCESS', message: 'Access denied to organization vault file.' } },
            403
          );
        }
      }

      const buffer = await storageAdapter.getFile(record.storage_key);
      const ext = extensionOf(record.file_name || record.storage_key);
      const contentType = ALLOWED_UPLOAD_TYPES[ext] || 'application/octet-stream';

      return streamFile(c, buffer, record.file_name, contentType, 'private, no-cache, no-store, must-revalidate');
    } catch (err: any) {
      console.error('[STORAGE-PRIVATE-STREAM-ERROR]', err);
      return c.json({ success: false, error: { code: 'STREAM_FAILED', message: 'File could not be streamed' } }, 500);
    }
  }

  /**
   * Deletes a file from both In-Built VPS vault and database registry.
   */
  public static async deleteFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const user = c.get('user');

    try {
      if (!user) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
      }

      const res = await db.query('SELECT * FROM media_files WHERE id = $1', [fileId]);

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'File not found' } }, 404);
      }

      const record = res.rows[0];

      // Tenant check fails closed, and only OWNER/ADMIN or the uploader may delete.
      const isSameTenant = Boolean(record.org_id) && record.org_id === user.orgId;
      const isUploader = record.uploaded_by && record.uploaded_by === user.userId;
      const canManage = user.role === 'OWNER' || user.role === 'ADMIN';

      if (!user.isSuperAdmin && !(isSameTenant && (canManage || isUploader))) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED_ACCESS', message: 'Access denied.' } }, 403);
      }

      await storageAdapter.deleteFile(record.storage_key);
      await db.query('DELETE FROM media_files WHERE id = $1', [fileId]);

      return c.json({ success: true, message: 'File deleted from VPS vault and registry successfully' });
    } catch (err: any) {
      console.error('[STORAGE-DELETE-ERROR]', err);
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: 'File deletion failed' } }, 500);
    }
  }
}
