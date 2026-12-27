/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Webhooks Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { clampLimit } from '../../core/http/pagination';
import { WebhooksService } from './webhooks.service';

export class WebhooksController {
  public static async listWebhooks(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    try {
      const webhooks = await WebhooksService.listWebhooks(orgId);
      return c.json({ success: true, data: { total: webhooks.length, webhooks } });
    } catch (err) {
      logger.error('integrations.webhooks_list_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: 'Webhooks are unavailable.' } }, 500);
    }
  }

  public static async createWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    let body: Record<string, any>;
    try { body = await c.req.json<Record<string, any>>(); }
    catch { return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Request body must be JSON.' } }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Webhook details are required.' } }, 400);
    }
    try {
      if (!body.name || !body.url) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'name and url are required' } },
          400
        );
      }

      const webhook = await WebhooksService.createWebhook(orgId, {
        name: body.name,
        url: body.url,
        secret: body.secret,
        events: body.events,
        isActive: body.isActive,
      });

      return c.json({ success: true, data: { webhook } }, 201);
    } catch (err) {
      logger.error('integrations.webhooks_creation_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'CREATION_FAILED', message: 'Webhook could not be created.' } }, 500);
    }
  }

  public static async updateWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const webhookId = c.req.param('id');
    if (!orgId || !webhookId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    let body: Record<string, any>;
    try { body = await c.req.json<Record<string, any>>(); }
    catch { return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Request body must be JSON.' } }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'Webhook details are required.' } }, 400);
    }
    try {
      const webhook = await WebhooksService.updateWebhook(orgId, webhookId, body);
      if (!webhook) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Webhook not found' } }, 404);
      }

      return c.json({ success: true, data: { webhook } });
    } catch (err) {
      logger.error('integrations.webhooks_update_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: 'Webhook could not be updated.' } }, 500);
    }
  }

  public static async deleteWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const webhookId = c.req.param('id');
    if (!orgId || !webhookId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    try {
      const success = await WebhooksService.deleteWebhook(orgId, webhookId);
      if (!success) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Webhook not found' } }, 404);
      }

      return c.json({ success: true, data: { message: 'Webhook deleted successfully' } });
    } catch (err) {
      logger.error('integrations.webhooks_delete_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: 'Webhook could not be deleted.' } }, 500);
    }
  }

  public static async testWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const webhookId = c.req.param('id');
    if (!orgId || !webhookId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    try {
      const log = await WebhooksService.testWebhook(orgId, webhookId);
      if (!log) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Webhook not found' } }, 404);
      }

      return c.json({ success: true, data: { message: 'Test ping dispatched', log } });
    } catch (err) {
      logger.error('integrations.webhooks_test_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'TEST_FAILED', message: 'Webhook test could not be sent.' } }, 500);
    }
  }

  public static async listLogs(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const webhookId = c.req.query('webhookId');
    // Bounded pagination: unclamped, `?limit=-1` reached PostgreSQL as a
    // negative LIMIT and failed the request with a 500.
    const limit = clampLimit(c.req.query('limit'));

    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    try {
      const logs = await WebhooksService.listWebhookLogs(orgId, webhookId, limit);
      return c.json({ success: true, data: { total: logs.length, logs } });
    } catch (err) {
      logger.error('integrations.webhooks_logs_failed', { org_id: orgId, error: sanitizeLogError(err) });
      return c.json({ success: false, error: { code: 'LOGS_FAILED', message: 'Webhook logs are unavailable.' } }, 500);
    }
  }
}

