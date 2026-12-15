/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Inbound Webhook Ingestion Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';

export class IncomingWebhookController {
  public static async handleIncoming(c: Context) {
    const token = c.req.param('token');
    if (!token) {
      return c.json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Token is required' } }, 400);
    }

    try {
      // 1. Authenticate webhook by incoming_token
      const whRes = await db.query(
        `SELECT id, org_id FROM organization_webhooks
         WHERE incoming_token = $1 AND is_active = TRUE`,
        [token]
      );

      if (whRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid or inactive webhook token' } }, 401);
      }

      const webhook = whRes.rows[0];
      const orgId = webhook.org_id;
      const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));

      // Phase D1: inbound webhooks are a generic ingestion + audit surface.
      // They no longer write into the retiring `crm_contacts` / `desk_tickets`
      // tables. Vedic modules can consume the logged payload asynchronously.
      const action = typeof body.action === 'string' && body.action.trim()
        ? body.action.trim()
        : 'ingest';
      const resultData = { type: 'generic', action, payload: body };

      // 2. Log incoming receipt
      await db.query(
        `INSERT INTO organization_webhook_logs (
          org_id, webhook_id, event, payload, response_status, response_body, duration_ms, is_success
        ) VALUES ($1, $2, $3, $4, 201, $5, 0, TRUE)`,
        [orgId, webhook.id, 'incoming.received', body, JSON.stringify(resultData)]
      ).catch(() => {});

      return c.json(
        {
          success: true,
          data: {
            message: 'Inbound payload successfully ingested',
            action,
            result: resultData,
          },
        },
        201
      );
    } catch (err: any) {
      console.error('[INTEGRATIONS] incoming webhook ingestion failed:', err?.message);
      return c.json({ success: false, error: { code: 'INGESTION_FAILED', message: 'Webhook ingestion failed' } }, 500);
    }
  }
}

