/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Router
 */

import { Hono } from 'hono';
import { DeskController } from './desk.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requirePermission } from '../../middlewares/rbac.middleware';

export const deskRouter = new Hono();

deskRouter.use('*', authMiddleware);

deskRouter.get('/tickets', requirePermission('desk:read'), DeskController.listTickets);
deskRouter.post('/tickets', requirePermission('desk:write'), DeskController.createTicket);
deskRouter.patch('/tickets/:id/status', requirePermission('desk:write'), DeskController.updateStatus);
