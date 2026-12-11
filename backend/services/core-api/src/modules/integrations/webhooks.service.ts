/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Sovereign Custom Integrations Engine (Rule 09.8)
 * Webhooks Dispatch & Delivery Service (Direct PostgreSQL Pool)
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import crypto from 'crypto';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { assertSafeExternalUrl } from '../../core/security/url-guard';
import { WebhookDispatcher } from './webhook.dispatcher';
import type {
  CreateWebhookInput,
  UpdateWebhookInput,
  WebhookDeliveryLog,
  WebhookEnvelope,
  WebhookRecord,
} from './integrations.types';

export class WebhooksService {
  public static async listWebhooks(orgId: string): Promise<WebhookRecord[]> {
    const res = await db.query(
      `SELECT * FROM organization_webhooks
       WHERE org_id = $1
       ORDER BY created_at DESC
       LIMIT 200`,
      [orgId]
    );
    return res.rows;
  }

  public static async getWebhook(orgId: string, id: string): Promise<WebhookRecord | null> {
    const res = await db.query(
      `SELECT * FROM organization_webhooks
       WHERE org_id = $1 AND id = $2`,
      [orgId, id]
    );
    return res.rows[0] || null;
  }

  public static async createWebhook(
    orgId: string,
    input: CreateWebhookInput
  ): Promise<WebhookRecord> {
    if (env.NODE_ENV !== 'test') {
      assertSafeExternalUrl(input.url);
    }
    const secret = input.secret?.trim() || `whsec_${crypto.randomBytes(24).toString('hex')}`;
    const incomingToken = `inc_${crypto.randomBytes(16).toString('hex')}`;
    const events = input.events && input.events.length > 0
      ? input.events
      : ['invoice.created', 'invoice.paid', 'contact.created', 'deal.won'];

    const res = await db.query(
      `INSERT INTO organization_webhooks (
        org_id, name, url, secret, events, is_active, incoming_token
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        orgId,
        input.name.trim(),
        input.url.trim(),
        secret,
        JSON.stringify(events),
        input.isActive ?? true,
        incomingToken,
      ]
    );
    return res.rows[0] as WebhookRecord;
  }

  public static async updateWebhook(
    orgId: string,
    id: string,
    input: UpdateWebhookInput
  ): Promise<WebhookRecord | null> {
    const current = await this.getWebhook(orgId, id);
    if (!current) return null;

    const name = input.name?.trim() || current.name;
    const url = input.url?.trim() || current.url;
    if (env.NODE_ENV !== 'test' && input.url) {
      assertSafeExternalUrl(url);
    }
    const secret = input.secret?.trim() || current.secret;
    const events = input.events ? JSON.stringify(input.events) : JSON.stringify(current.events);
    const isActive = input.isActive !== undefined ? input.isActive : current.is_active;

    const res = await db.query(
      `UPDATE organization_webhooks
       SET name = $1, url = $2, secret = $3, events = $4, is_active = $5, updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $6 AND id = $7
       RETURNING *`,
      [name, url, secret, events, isActive, orgId, id]
    );
    return res.rows[0] as WebhookRecord;
  }

  public static async deleteWebhook(orgId: string, id: string): Promise<boolean> {
    const res = await db.query(
      `DELETE FROM organization_webhooks WHERE org_id = $1 AND id = $2 RETURNING id`,
      [orgId, id]
    );
    return res.rows.length > 0;
  }

  public static async listWebhookLogs(
    orgId: string,
    webhookId?: string,
    limit = 50
  ): Promise<WebhookDeliveryLog[]> {
    let sql = `SELECT * FROM organization_webhook_logs WHERE org_id = $1`;
    const params: any[] = [orgId];

    if (webhookId) {
      sql += ` AND webhook_id = $2`;
      params.push(webhookId);
    }
    sql += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(Math.min(limit, 100));

    const res = await db.query(sql, params);
    return res.rows;
  }

  public static async dispatchWebhookEvent(
    orgId: string,
    event: string,
    data: any
  ): Promise<{ sent: number; successful: number }> {
    try {
      const res = await db.query(
        `SELECT * FROM organization_webhooks
         WHERE org_id = $1 AND is_active = TRUE AND events @> $2::jsonb`,
        [orgId, JSON.stringify([event])]
      );

      if (res.rows.length === 0) {
        return { sent: 0, successful: 0 };
      }

      const webhooks = res.rows as WebhookRecord[];
      let successful = 0;

      for (const webhook of webhooks) {
        const envelope: WebhookEnvelope = {
          id: crypto.randomUUID(),
          event,
          orgId,
          timestamp: new Date().toISOString(),
          data,
        };

        const result = await this.deliverPayload(webhook, envelope);
        if (result.is_success) successful++;
      }

      return { sent: webhooks.length, successful };
    } catch (err: any) {
      console.error('[WEBHOOK_DISPATCH_ERROR]', err.message);
      return { sent: 0, successful: 0 };
    }
  }

  public static async testWebhook(
    orgId: string,
    webhookId: string
  ): Promise<WebhookDeliveryLog | null> {
    const webhook = await this.getWebhook(orgId, webhookId);
    if (!webhook) return null;

    const envelope: WebhookEnvelope = {
      id: crypto.randomUUID(),
      event: 'test.ping',
      orgId,
      timestamp: new Date().toISOString(),
      data: {
        message: 'Ping from NASVEN Sovereign Custom Integrations Engine',
        system: 'NASVEN Core API',
        testId: crypto.randomBytes(8).toString('hex'),
      },
    };

    // A manual ping is a single-shot probe: no background retries, so the
    // operator sees the real answer of the endpoint immediately.
    return await this.deliverPayload(webhook, envelope, { maxAttempts: 1 });
  }

  /**
   * Delegates to the retry-aware dispatcher (Rule 09.8 delivery guarantees).
   * The first attempt is awaited; transient failures are retried with backoff.
   */
  private static async deliverPayload(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    options: { maxAttempts?: number } = {}
  ): Promise<WebhookDeliveryLog> {
    return await WebhookDispatcher.deliver(webhook, envelope, options);
  }
}

