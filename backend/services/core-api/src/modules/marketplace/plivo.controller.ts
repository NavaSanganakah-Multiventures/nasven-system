/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plivo Telephony & SMS Controller
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import { Context } from 'hono';
import { PlivoService } from './plivo.service';
import { PlivoXmlBuilder } from './providers/plivo-xml.service';

export class PlivoController {
  private static async parsePayload(c: Context): Promise<Record<string, any>> {
    const contentType = c.req.header('content-type') || '';
    if (contentType.includes('application/json')) {
      return await c.req.json().catch(() => ({}));
    }
    const form = await c.req.parseBody().catch(() => ({}));
    if (Object.keys(form).length > 0) return form;
    return await c.req.json().catch(() => ({}));
  }

  public static async bridgeCall(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.id;
    if (!orgId) return c.json({ success: false, error: 'Organization context missing' }, 400);

    const body = await c.req.json().catch(() => ({}));
    const { agentPhone, contactPhone, greeting, record, leadId } = body;

    if (!agentPhone || !contactPhone) {
      return c.json({ success: false, error: 'agentPhone and contactPhone are required' }, 400);
    }

    try {
      const result = await PlivoService.bridgeCall(orgId, userId, {
        agentPhone,
        contactPhone,
        greeting,
        record: record !== false,
        leadId,
      });
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async sendSms(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.id;
    if (!orgId) return c.json({ success: false, error: 'Organization context missing' }, 400);

    const body = await c.req.json().catch(() => ({}));
    const { to, text, from, leadId } = body;

    if (!to || !text) {
      return c.json({ success: false, error: "'to' and 'text' fields are required" }, 400);
    }

    try {
      const result = await PlivoService.sendSms(orgId, userId, { to, text, from, leadId });
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async getCallHistory(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    if (!orgId) return c.json({ success: false, error: 'Organization context missing' }, 400);

    const limit = Number(c.req.query('limit') || 50);
    const history = await PlivoService.getCallHistory(orgId, limit);
    return c.json({ success: true, data: { calls: history } });
  }

  public static async handleAnswerWebhook(c: Context) {
    const type = c.req.query('type') || 'announcement';
    const text = c.req.query('text') || 'Namaste! Welcome to Nasven Telephony.';

    if (type === 'bridge') {
      const contact = c.req.query('contact') || '';
      const callerId = c.req.query('callerId') || '';
      const greeting = c.req.query('greeting') || 'Connecting you to client';
      const record = c.req.query('record') === 'true';

      const xml = PlivoXmlBuilder.buildBridge(contact, callerId, {
        greeting,
        recordActionUrl: record ? 'https://api.nasven.com/api/v1/marketplace/plivo/webhooks/recording' : undefined,
      });

      return new Response(xml, {
        headers: { 'Content-Type': 'application/xml; charset=utf-8' },
      });
    }

    const xml = PlivoXmlBuilder.buildAnnouncement(text);
    return new Response(xml, {
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    });
  }

  public static async handleHangupWebhook(c: Context) {
    const body = await PlivoController.parsePayload(c);
    const result = await PlivoService.handleHangupWebhook(body);
    return c.json({ success: true, data: result });
  }

  public static async handleRecordingWebhook(c: Context) {
    const body = await PlivoController.parsePayload(c);
    const result = await PlivoService.handleRecordingWebhook(body);
    return c.json({ success: true, data: result });
  }

  public static async handleInboundSmsWebhook(c: Context) {
    const body = await PlivoController.parsePayload(c);
    const result = await PlivoService.handleInboundSmsWebhook(body);
    return c.json({ success: true, data: result });
  }
}
