/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 17 Mobile Sync Routes (/api/v1/mobile/*)
 * Rule 12 compliant (< 250 lines).
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { MobileSyncController } from './mobile-sync.controller';

export const mobileRouter = new Hono();

mobileRouter.use('*', authMiddleware);

mobileRouter.get('/sync/status', MobileSyncController.status);
mobileRouter.post('/sync/push', MobileSyncController.push);
mobileRouter.get('/sync/pull', MobileSyncController.pull);
