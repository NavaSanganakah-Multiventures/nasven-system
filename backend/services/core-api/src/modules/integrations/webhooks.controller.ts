/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Webhooks Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LIST_FAILED', message: err.message } }, 500);
    }
  }

  public static async createWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) {
      return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing orgId' } }, 401);
    }

    try {
      const body = await c.req.json<Record<string, any>>();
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'CREATION_FAILED', message: err.message } }, 500);
    }
  }

  public static async updateWebhook(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const webhookId = c.req.param('id');
    if (!orgId || !webhookId) {
      return c.json({ success: false, error: { code: 'INVALID_REQUEST', message: 'Missing parameters' } }, 400);
    }

    try {
      const body = await c.req.json<Record<string, any>>();
      const webhook = await WebhooksService.updateWebhook(orgId, webhookId, body);
      if (!webhook) {
        return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Webhook not found' } }, 404);
      }

      return c.json({ success: true, data: { webhook } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'UPDATE_FAILED', message: err.message } }, 500);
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DELETE_FAILED', message: err.message } }, 500);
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'TEST_FAILED', message: err.message } }, 500);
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LOGS_FAILED', message: err.message } }, 500);
    }
  }
}

