/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage Router
 * File Upload and Unified Media Proxy endpoints.
 */

import { Hono } from 'hono';
import { StorageController } from './storage.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const storageRouter = new Hono();

// Upload requires authentication
storageRouter.post('/upload', authMiddleware, StorageController.upload);

// Media proxy is accessible via unique fileId
storageRouter.get('/files/:file_id', StorageController.getFile);

// File deletion requires authentication
storageRouter.delete('/files/:file_id', authMiddleware, StorageController.deleteFile);
