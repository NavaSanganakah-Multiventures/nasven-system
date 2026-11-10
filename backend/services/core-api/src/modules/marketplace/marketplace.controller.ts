/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Marketplace Controller
 * Rule 12 — Sub-250 Lines Modular Implementation | Rule 13 — Zero Frontend Guesswork
 */

import { Context } from 'hono';
import { MarketplaceService } from './marketplace.service';

export class MarketplaceController {
  public static async getCatalog(c: Context) {
    try {
      const extensions = await MarketplaceService.getCatalog();
      return c.json({ success: true, data: { extensions } });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 500);
    }
  }

  public static async getInstalled(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);

    try {
      const installed = await MarketplaceService.getInstalledExtensions(orgId);
      return c.json({ success: true, data: { installed } });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 500);
    }
  }

  public static async install(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId;
    const slug = c.req.param('slug');

    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);
    if (!slug) return c.json({ success: false, error: 'Extension slug required' }, 400);

    try {
      const body = await c.req.json().catch(() => ({}));
      const config = body.config || body;
      const result = await MarketplaceService.installExtension(orgId, userId, slug, config);
      return c.json({ success: true, message: `Extension '${slug}' installed successfully`, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async uninstall(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const slug = c.req.param('slug');

    if (!orgId || !slug) return c.json({ success: false, error: 'Org and slug required' }, 400);

    try {
      await MarketplaceService.uninstallExtension(orgId, slug);
      return c.json({ success: true, message: `Extension '${slug}' uninstalled` });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async toggle(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const slug = c.req.param('slug');

    if (!orgId || !slug) return c.json({ success: false, error: 'Org and slug required' }, 400);

    try {
      const body = await c.req.json().catch(() => ({}));
      const isEnabled = Boolean(body.isEnabled ?? true);
      const updated = await MarketplaceService.toggleExtension(orgId, slug, isEnabled);
      return c.json({ success: true, data: updated });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async sendMessage(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);

    try {
      const body = await c.req.json();
      if (!body.to) return c.json({ success: false, error: 'Recipient phone number is required' }, 400);

      const result = await MarketplaceService.sendMessage(orgId, body.slug, {
        to: body.to,
        body: body.body || body.message,
        templateName: body.templateName,
        templateData: body.templateData,
        leadId: body.leadId,
      });

      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async initiateCall(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);

    try {
      const body = await c.req.json();
      if (!body.to) return c.json({ success: false, error: 'Recipient phone number is required' }, 400);

      const result = await MarketplaceService.initiateCall(orgId, body.slug, {
        to: body.to,
        from: body.from,
        sayText: body.sayText,
        leadId: body.leadId,
      });

      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async getActivityLogs(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);

    const limit = Number(c.req.query('limit') || 50);
    const offset = Number(c.req.query('offset') || 0);

    try {
      const logs = await MarketplaceService.getActivityLogs(orgId, limit, offset);
      return c.json({ success: true, data: { logs } });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 500);
    }
  }

  public static async getStats(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context required' }, 400);

    try {
      const stats = await MarketplaceService.getStats(orgId);
      return c.json({ success: true, data: stats });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 500);
    }
  }

  public static async handleWebhookGet(c: Context) {
    const slug = c.req.param('slug');
    const mode = c.req.query('hub.mode');
    const token = c.req.query('hub.verify_token');
    const challenge = c.req.query('hub.challenge');

    if (slug === 'whatsapp-cloud' && mode === 'subscribe' && challenge) {
      // Meta challenge verification
      return c.text(challenge, 200);
    }

    if (slug === 'plivo-voice-sms' && c.req.path.endsWith('/answer')) {
      const text = c.req.query('text') || 'Connecting your call with Nasven';
      const provider = MarketplaceService;
      // return XML
      const escaped = text.replace(/[<>&'"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
      const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Speak voice="WOMAN">${escaped}</Speak></Response>`;
      return c.text(xml, 200, { 'Content-Type': 'application/xml' });
    }

    return c.json({ status: 'OK', slug }, 200);
  }

  public static async handleWebhookPost(c: Context) {
    const slug = c.req.param('slug');
    if (!slug) return c.json({ success: false, error: 'Slug parameter required' }, 400);

    const rawBody = await c.req.text();
    let body = {};
    try {
      body = JSON.parse(rawBody);
    } catch {
      // Raw form-url-encoded or text
    }

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(c.req.header())) {
      if (typeof v === 'string') headers[k.toLowerCase()] = v;
    }

    try {
      const result = await MarketplaceService.handleInboundWebhook(slug, headers, rawBody, body);
      // Review M8: unauthenticated / mis-signed webhooks are rejected outright.
      if ((result as any).unauthorized) {
        return c.json({ success: false, error: { code: 'WEBHOOK_UNAUTHORIZED', message: 'Webhook signature verification failed' } }, 401);
      }
      return c.json({ success: true, ...result }, 200);
    } catch (err: any) {
      console.error('[MARKETPLACE-WEBHOOK-ERROR]', err);
      return c.json({ success: false, error: { code: 'WEBHOOK_FAILED', message: 'Webhook could not be processed' } }, 500);
    }
  }
}
