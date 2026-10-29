/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Real-Time Calls & WebRTC Routes
 */

import { Hono } from 'hono';
import { CallsController } from './calls.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const callsRouter = new Hono();

callsRouter.use('*', authMiddleware);

callsRouter.post('/rooms', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CallsController.createRoom);
callsRouter.patch('/sessions/:id/end', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CallsController.endCall);
callsRouter.get('/logs', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CallsController.listCallLogs);
callsRouter.post('/dialer/initiate', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), CallsController.initiateDialer);
