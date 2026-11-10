/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Inference & Smart Assistant Routes
 */

import { Hono } from 'hono';
import { AiController } from './ai.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const aiRouter = new Hono();

aiRouter.use('*', authMiddleware);

aiRouter.post('/generate', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), AiController.generateText);
aiRouter.post('/suggest-reply', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), AiController.suggestSupportReply);
aiRouter.post('/analyze-lead', rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']), AiController.analyzeLead);

// Provider capability report (AVAILABLE / NOT_CONFIGURED / COMING_SOON / UNAVAILABLE)
aiRouter.get('/capabilities', rbacMiddleware(['OWNER', 'ADMIN']), AiController.getCapabilities);

// Gateway configuration & health telemetry
aiRouter.get('/config', rbacMiddleware(['OWNER', 'ADMIN']), AiController.getConfig);
aiRouter.put('/config', rbacMiddleware(['OWNER', 'ADMIN']), AiController.updateConfig);

