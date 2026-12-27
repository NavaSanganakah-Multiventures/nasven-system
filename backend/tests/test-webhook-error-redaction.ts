/** Regression coverage for webhook controller failure responses. */
import assert from 'node:assert/strict';
import { Hono } from 'hono';
import { WebhooksController } from '../services/core-api/src/modules/integrations/webhooks.controller';
import { WebhooksService } from '../services/core-api/src/modules/integrations/webhooks.service';

async function run(): Promise<void> {
  const app = new Hono();
  app.use('*', async (c, next) => { c.set('orgId' as never, 'test-org' as never); await next(); });
  app.get('/hooks', WebhooksController.listWebhooks);
  app.post('/hooks', WebhooksController.createWebhook);
  app.put('/hooks/:id', WebhooksController.updateWebhook);
  app.delete('/hooks/:id', WebhooksController.deleteWebhook);
  app.post('/hooks/:id/test', WebhooksController.testWebhook);
  app.get('/logs', WebhooksController.listLogs);
  const original = {
    listWebhooks: WebhooksService.listWebhooks,
    createWebhook: WebhooksService.createWebhook,
    updateWebhook: WebhooksService.updateWebhook,
    deleteWebhook: WebhooksService.deleteWebhook,
    testWebhook: WebhooksService.testWebhook,
    listWebhookLogs: WebhooksService.listWebhookLogs,
  };
  const marker = 'internal-webhook-database-detail';
  WebhooksService.listWebhooks = async () => { throw new Error(marker); };
  WebhooksService.createWebhook = async () => { throw new Error(marker); };
  WebhooksService.updateWebhook = async () => { throw new Error(marker); };
  WebhooksService.deleteWebhook = async () => { throw new Error(marker); };
  WebhooksService.testWebhook = async () => { throw new Error(marker); };
  WebhooksService.listWebhookLogs = async () => { throw new Error(marker); };
  try {
    const cases = [
      ['/hooks', 'GET', 'LIST_FAILED'], ['/hooks', 'POST', 'CREATION_FAILED'],
      ['/hooks/id', 'PUT', 'UPDATE_FAILED'], ['/hooks/id', 'DELETE', 'DELETE_FAILED'],
      ['/hooks/id/test', 'POST', 'TEST_FAILED'], ['/logs', 'GET', 'LOGS_FAILED'],
    ] as const;
    for (const [path, method, code] of cases) {
      const body = method === 'POST' && path === '/hooks' ? '{"name":"Test","url":"https://example.com/hook"}' : '{}';
      const res = await app.request(path, method === 'POST' || method === 'PUT'
        ? { method, headers: { 'Content-Type': 'application/json' }, body }
        : { method });
      const text = await res.text();
      assert.equal(res.status, 500);
      assert.equal(JSON.parse(text).error.code, code);
      assert.ok(!text.includes(marker));
    }
    for (const path of ['/hooks', '/hooks/id']) {
      for (const body of ['{', 'null', '[]', '"x"']) {
        const res = await app.request(path, { method: path === '/hooks' ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body });
        assert.equal(res.status, 400);
        assert.equal((await res.json()).error.code, 'INVALID_INPUT');
      }
    }
    console.log('Webhook error redaction: 14 passed, 0 failed');
  } finally {
    WebhooksService.listWebhooks = original.listWebhooks;
    WebhooksService.createWebhook = original.createWebhook;
    WebhooksService.updateWebhook = original.updateWebhook;
    WebhooksService.deleteWebhook = original.deleteWebhook;
    WebhooksService.testWebhook = original.testWebhook;
    WebhooksService.listWebhookLogs = original.listWebhookLogs;
  }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
