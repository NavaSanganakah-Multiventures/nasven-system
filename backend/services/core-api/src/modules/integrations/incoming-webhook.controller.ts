/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Inbound Webhook Ingestion Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class IncomingWebhookController {
  public static async handleIncoming(c: Context) {
    const token = c.req.param('token');
    if (!token) {
      return c.json({ success: false, error: { code: 'INVALID_TOKEN', message: 'Token is required' } }, 400);
    }

    try {
      // 1. Authenticate webhook by incoming_token
      const whRes = await db.query(
        `SELECT id, org_id, name, is_active FROM organization_webhooks
         WHERE incoming_token = $1 AND is_active = TRUE`,
        [token]
      );

      if (whRes.rows.length === 0) {
        return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid or inactive webhook token' } }, 401);
      }

      const webhook = whRes.rows[0];
      const orgId = webhook.org_id;
      const body = await c.req.json().catch(() => ({}));

      const action = body.action || (body.ticket_title || body.subject ? 'create_ticket' : 'create_contact');
      let resultData: any = null;

      // 2. Action: Ingest CRM Contact
      if (action === 'create_contact' || body.firstName || body.name || body.email) {
        const fullName = body.name || body.fullName || '';
        const firstName = body.firstName || fullName.split(' ')[0] || 'Inbound Lead';
        const lastName = body.lastName || fullName.split(' ').slice(1).join(' ') || null;
        const email = body.email || null;
        const phone = body.phone || null;

        const contactRes = await db.query(
          `INSERT INTO crm_contacts (
            org_id, first_name, last_name, email, phone, lead_status, custom_fields
          ) VALUES ($1, $2, $3, $4, $5, 'NEW', $6)
          RETURNING id, org_id, first_name, last_name, email, phone, lead_status, created_at`,
          [
            orgId,
            firstName,
            lastName,
            email,
            phone,
            JSON.stringify({
              source: 'INCOMING_WEBHOOK',
              webhookName: webhook.name,
              webhookId: webhook.id,
              rawPayload: body,
            }),
          ]
        );
        resultData = { type: 'contact', contact: contactRes.rows[0] };
      } else if (action === 'create_ticket') {
        // 3. Action: Ingest Desk Ticket
        const ticketRes = await db.query(
          `INSERT INTO desk_tickets (
            org_id, title, description, priority, status, contact_email, custom_fields
          ) VALUES ($1, $2, $3, $4, 'OPEN', $5, $6)
          RETURNING id, org_id, title, priority, status, created_at`,
          [
            orgId,
            body.subject || body.ticket_title || 'Inbound Webhook Ticket',
            body.description || JSON.stringify(body),
            body.priority || 'MEDIUM',
            body.email || null,
            JSON.stringify({ source: 'INCOMING_WEBHOOK', webhookId: webhook.id }),
          ]
        );
        resultData = { type: 'ticket', ticket: ticketRes.rows[0] };
      } else {
        resultData = { type: 'generic', payload: body };
      }

      // 4. Log incoming receipt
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
      return c.json({ success: false, error: { code: 'INGESTION_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}

