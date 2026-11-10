/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plivo Telephony Routes — voice only
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import { Hono } from 'hono';
import { PlivoController } from './plivo.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const plivoRouter = new Hono();

// Public Plivo Webhook Callbacks (Unauthenticated external webhooks)
plivoRouter.get('/webhooks/answer', PlivoController.handleAnswerWebhook);
plivoRouter.post('/webhooks/answer', PlivoController.handleAnswerWebhook);
plivoRouter.post('/webhooks/hangup', PlivoController.handleHangupWebhook);
plivoRouter.post('/webhooks/recording', PlivoController.handleRecordingWebhook);

// Protected Tenant-Scoped Communication Endpoints
plivoRouter.post(
  '/bridge-call',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  PlivoController.bridgeCall
);

plivoRouter.get(
  '/calls',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  PlivoController.getCallHistory
);
