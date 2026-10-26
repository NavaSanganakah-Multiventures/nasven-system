/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Social & Omnichannel Routes
 */

import { Hono } from 'hono';
import { SocialController } from './social.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const socialRouter = new Hono();

// Public Webhook endpoints for Meta / WhatsApp Cloud API
socialRouter.get('/webhook', SocialController.verifyWebhook);
socialRouter.post('/webhook', SocialController.receiveWebhook);

// Protected Inbox & Campaigns
socialRouter.use('/conversations/*', authMiddleware);
socialRouter.use('/conversations', authMiddleware);
socialRouter.use('/broadcast', authMiddleware);

socialRouter.get('/conversations', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), SocialController.listConversations);
socialRouter.get('/conversations/:conversationId/messages', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), SocialController.listMessages);
socialRouter.post('/conversations/:conversationId/messages', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), SocialController.sendMessage);
socialRouter.post('/broadcast', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']), SocialController.broadcast);
