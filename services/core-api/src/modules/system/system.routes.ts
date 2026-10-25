/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * System & Migration Router
 */

import { Hono } from 'hono';
import { SystemController } from './system.controller';

export const systemRouter = new Hono();

// Status can be inspected by authorized administrators
systemRouter.get('/migrations/status', SystemController.getMigrationStatus);

// Migration execution (protected by X-Migration-Secret)
systemRouter.post('/migrations/apply', SystemController.applyMigrations);
