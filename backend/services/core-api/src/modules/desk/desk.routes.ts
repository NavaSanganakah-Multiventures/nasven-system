/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk Routes
 */

import { Hono } from 'hono';
import { DeskController } from './desk.controller';
import { DeskMessagesController } from './desk.messages.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const deskRouter = new Hono();

deskRouter.use('*', authMiddleware);

// Support Tickets & SLA Lifecycle
deskRouter.get('/tickets', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.listTickets);
deskRouter.get('/tickets/:id', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.getTicket);
deskRouter.post('/tickets', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.createTicket);
deskRouter.patch('/tickets/:id/status', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.updateStatus);
deskRouter.patch('/tickets/:id/escalate', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskController.escalateTicket);
deskRouter.delete('/tickets/:id', rbacMiddleware(['OWNER', 'ADMIN']), DeskController.deleteTicket);

// Ticket Conversation & Messages
deskRouter.get('/tickets/:id/messages', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskMessagesController.listMessages);
deskRouter.post('/tickets/:id/messages', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), DeskMessagesController.createMessage);
