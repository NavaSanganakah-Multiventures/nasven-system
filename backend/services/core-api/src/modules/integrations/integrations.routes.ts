/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Integrations Router (API Keys, Outbound Webhooks, Delivery Logs & Inbound Ingestion)
 * Rule 12 compliant: Sub-250 lines modular router.
 */

import { Context, Hono } from 'hono';
import { ApiKeysController } from './api-keys.controller';
import { WebhooksController } from './webhooks.controller';
import { IncomingWebhookController } from './incoming-webhook.controller';
import { apiKeyAuth, type ApiKeyAuthEnv } from './api-key-auth.middleware';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const integrationsRouter = new Hono();

// 1. Inbound Webhook Ingestion (Public Endpoint authenticated via incoming_token)
integrationsRouter.post('/incoming/:token', IncomingWebhookController.handleIncoming);

// 2. Programmatic API Key Verifier / Ping (Authenticated via API Key)
integrationsRouter.get('/verify-key', apiKeyAuth(), (c: Context<ApiKeyAuthEnv>) => {
  const apiKey = c.get('apiKey');
  const orgId = c.get('orgId');
  return c.json({
    success: true,
    data: {
      message: 'API Key is valid and active',
      orgId,
      keyName: apiKey?.name,
      scopes: apiKey?.scopes,
      expiresAt: apiKey?.expires_at,
    },
  });
});

// 3. API Key Management (Authenticated via JWT Session, restricted to OWNER & ADMIN)
integrationsRouter.get(
  '/api-keys',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  ApiKeysController.listKeys
);
integrationsRouter.post(
  '/api-keys',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  ApiKeysController.createKey
);
integrationsRouter.post(
  '/api-keys/:id/revoke',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  ApiKeysController.revokeKey
);
integrationsRouter.delete(
  '/api-keys/:id',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  ApiKeysController.deleteKey
);

// 4. Webhook Management (Authenticated via JWT Session, restricted to OWNER & ADMIN)
integrationsRouter.get(
  '/webhooks',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.listWebhooks
);
integrationsRouter.post(
  '/webhooks',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.createWebhook
);
integrationsRouter.put(
  '/webhooks/:id',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.updateWebhook
);
integrationsRouter.delete(
  '/webhooks/:id',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.deleteWebhook
);
integrationsRouter.post(
  '/webhooks/:id/test',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.testWebhook
);
integrationsRouter.get(
  '/webhooks/logs',
  authMiddleware,
  rbacMiddleware(['OWNER', 'ADMIN']),
  WebhooksController.listLogs
);
