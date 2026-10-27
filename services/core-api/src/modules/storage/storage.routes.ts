/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Router
 * Dual-Zone In-Built VPS Media Engine:
 * - /public/:file_id -> Unauthenticated public media streaming (thumbnails, banners, avatars)
 * - /files/:file_id  -> Auth-protected private media vault (invoices, certificates, private docs)
 */

import { Hono } from 'hono';
import { StorageController } from './storage.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const storageRouter = new Hono();

// Public media stream (Zero authentication required)
storageRouter.get('/public/:file_id', StorageController.getPublicFile);

// Upload requires authentication
storageRouter.post('/upload', authMiddleware, StorageController.upload);

// Protected private media vault requires authentication & org verification
storageRouter.get('/files/:file_id', authMiddleware, StorageController.getPrivateFile);

// File deletion requires authentication & org verification
storageRouter.delete('/files/:file_id', authMiddleware, StorageController.deleteFile);
