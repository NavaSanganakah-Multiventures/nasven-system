/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketplace & Extension Ecosystem Routes
 * Rule 12 — Sub-250 Lines Modular Implementation | Rule 13 — Zero-Impact Extensibility
 */

import { Hono } from 'hono';
import { MarketplaceController } from './marketplace.controller';
import { plivoRouter } from './plivo.routes';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const marketplaceRouter = new Hono();

// Plivo Specialized Telephony & SMS Sub-Router
marketplaceRouter.route('/plivo', plivoRouter);

// Public / Webhook Endpoints (External callers: Meta, Plivo, Arattai)
marketplaceRouter.get('/catalog', MarketplaceController.getCatalog);
marketplaceRouter.get('/webhooks/:slug', MarketplaceController.handleWebhookGet);
marketplaceRouter.get('/webhooks/:slug/answer', MarketplaceController.handleWebhookGet);
marketplaceRouter.post('/webhooks/:slug', MarketplaceController.handleWebhookPost);

// Organization-Scoped Protected Endpoints
marketplaceRouter.get('/stats', authMiddleware, MarketplaceController.getStats);
marketplaceRouter.get('/installed', authMiddleware, MarketplaceController.getInstalled);
marketplaceRouter.post('/install/:slug', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), MarketplaceController.install);
marketplaceRouter.post('/toggle/:slug', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), MarketplaceController.toggle);
marketplaceRouter.delete('/uninstall/:slug', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), MarketplaceController.uninstall);

// Communication Quick Actions (CRM, LMS, Books, Desk)
marketplaceRouter.post(
  '/quick-actions/send-message',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  MarketplaceController.sendMessage
);
marketplaceRouter.post(
  '/quick-actions/initiate-call',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  MarketplaceController.initiateCall
);
marketplaceRouter.get(
  '/activity-logs',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  MarketplaceController.getActivityLogs
);
