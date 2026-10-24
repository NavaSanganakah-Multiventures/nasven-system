/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Controller & Unified Media Proxy
 * Never exposes raw Zoho Catalyst URLs; all media flows via /api/v1/storage/files/:file_id
 */

import { Context } from 'hono';
import { storageAdapter } from '../../core/adapters/storage.adapter';

// In-memory catalog of media files
const mediaCatalog = new Map<string, any>();

export class StorageController {
  public static async upload(c: Context) {
    try {
      const user = c.get('user');
      const orgId = c.get('orgId') || user?.orgId || 'org_system';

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

      const fileId = `file_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const record = {
        id: fileId,
        orgId,
        uploadedBy: user?.userId || 'usr_anonymous',
        fileName: fileObj.name || 'unnamed_upload',
        fileSize: uploadResult.sizeBytes,
        mimeType: fileObj.type || 'application/octet-stream',
        storageDriver: uploadResult.driver,
        storageKey: uploadResult.storageKey,
        proxyUrl: `/api/v1/storage/files/${fileId}`,
        createdAt: new Date().toISOString(),
      };

      mediaCatalog.set(fileId, record);

      return c.json({ success: true, data: record }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'UPLOAD_FAILED', message: err.message } },
        500
      );
    }
  }

  public static async getFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const record = mediaCatalog.get(fileId);

    if (!record) {
      return c.json(
        { success: false, error: { code: 'FILE_NOT_FOUND', message: 'Requested file not found' } },
        404
      );
    }

    try {
      const buffer = await storageAdapter.getFile(record.storageKey);
      c.header('Content-Type', record.mimeType);
      c.header(
        'Content-Disposition',
        `inline; filename="${encodeURIComponent(record.fileName)}"`
      );
      c.header('Content-Length', buffer.length.toString());
      return c.body(new Uint8Array(buffer));
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'STREAM_FAILED', message: err.message } },
        500
      );
    }
  }

  public static async deleteFile(c: Context) {
    const fileId = c.req.param('file_id') || '';
    const record = mediaCatalog.get(fileId);

    if (!record) {
      return c.json(
        { success: false, error: { code: 'FILE_NOT_FOUND', message: 'File not found' } },
        404
      );
    }

    await storageAdapter.deleteFile(record.storageKey);
    mediaCatalog.delete(fileId);

    return c.json({ success: true, message: 'File successfully deleted' });
  }
}
