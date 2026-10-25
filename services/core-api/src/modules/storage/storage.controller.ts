/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Controller & Unified Media Proxy
 * Never exposes raw external URLs; media streams via /api/v1/storage/files/:file_id
 * Live PostgreSQL 17 media_files tracking
 */

import { Context } from 'hono';
import { storageAdapter } from '../../core/adapters/storage.adapter';
import { db } from '../../core/db/pool';

export class StorageController {
  public static async upload(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId;
      const uploadedBy = user?.userId;

      const body = await c.req.parseBody();
      const file = body['file'];

      if (!file || typeof file === 'string') {
        return c.json(
          { success: false, error: { code: 'FILE_REQUIRED', message: 'Binary file is required' } },
          400
        );
      }

      const fileObj = file as File;
      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const uploadResult = await storageAdapter.saveFile(
        buffer,
        fileObj.name || 'unnamed_upload',
        orgId
      );

      const res = await db.query(
        `INSERT INTO media_files (org_id, uploaded_by, file_name, file_size, mime_type, storage_driver, storage_key, is_public)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
         RETURNING id, org_id, file_name, file_size, mime_type, storage_driver, storage_key, created_at`,
        [
          orgId,
          uploadedBy,
          fileObj.name || 'unnamed_upload',
          uploadResult.sizeBytes,
          fileObj.type || 'application/octet-stream',
          uploadResult.driver,
          uploadResult.storageKey,
        ]
      );

      const saved = res.rows[0];
      return c.json(
        {
          success: true,
          data: {
            ...saved,
            proxyUrl: `/api/v1/storage/files/${saved.id}`,
          },
        },
        201
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPLOAD_FAILED', message: err.message } }, 500);
    }
  }

  public static async getFile(c: Context) {
    const fileId = c.req.param('file_id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM media_files WHERE id = $1',
        [fileId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'FILE_NOT_FOUND', message: 'Requested file not found' } }, 404);
      }

      const record = res.rows[0];
      const buffer = await storageAdapter.getFile(record.storage_key);

      c.header('Content-Type', record.mime_type);
      c.header('Content-Disposition', `inline; filename="${encodeURIComponent(record.file_name)}"`);
      c.header('Content-Length', buffer.length.toString());
      return c.body(new Uint8Array(buffer));
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'STREAM_FAILED', message: err.message } }, 500);
    }
  }

  public static async deleteFile(c: Context) {
    const fileId = c.req.param('file_id') || '';

    try {
      const res = await db.query(
        'SELECT * FROM media_files WHERE id = $1',
        [fileId]
      );

      if (res.rows.length === 0) {
        return c.json({ success: false, error: { code: 'FILE_NOT_FOUND', message: 'Requested file not found' } }, 404);
      }

      const record = res.rows[0];
      await storageAdapter.deleteFile(record.storage_key);
      await db.query('DELETE FROM media_files WHERE id = $1', [fileId]);

      return c.json({ success: true, message: 'File deleted from vault and registry successfully' });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
    }
  }
}
