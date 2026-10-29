/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Routes
 */

import { Hono } from 'hono';
import { DeskController } from './desk.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const deskRouter = new Hono();

deskRouter.use('*', authMiddleware);

deskRouter.get('/tickets', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.listTickets);
deskRouter.get('/tickets/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.getTicket);
deskRouter.post('/tickets', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.createTicket);
deskRouter.patch('/tickets/:id/status', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.updateStatus);
deskRouter.delete('/tickets/:id', rbacMiddleware(['OWNER', 'ADMIN']), DeskController.deleteTicket);
