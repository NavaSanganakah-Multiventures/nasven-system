/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Webhook Delivery Audit Log Store
 *
 * Writes one row per delivery attempt into `organization_webhook_logs`
 * (columns added by migration 0034). Kept separate from the dispatcher so both
 * files stay well inside the Rule 12 line budget.
 */

import { db } from '../../core/db/pool';
import type { AttemptOutcome } from './webhook.sender';
import type { WebhookDeliveryLog, WebhookEnvelope, WebhookRecord } from './integrations.types';

export class WebhookDeliveryLogStore {
  public static async record(
    webhook: WebhookRecord,
    envelope: WebhookEnvelope,
    outcome: AttemptOutcome,
    attempt: number,
    maxAttempts: number,
    nextRetryAt: string | null
  ): Promise<WebhookDeliveryLog> {
    const res = await db.query(
      `INSERT INTO organization_webhook_logs (
        org_id, webhook_id, event, payload, response_status, response_body, duration_ms, is_success,
        attempt, max_attempts, delivery_id, next_retry_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        webhook.org_id,
        webhook.id,
        envelope.event,
        envelope,
        outcome.status,
        outcome.bodyText,
        outcome.durationMs,
        outcome.isSuccess,
        attempt,
        maxAttempts,
        envelope.id,
        nextRetryAt,
      ]
    );
    return res.rows[0] as WebhookDeliveryLog;
  }
}
