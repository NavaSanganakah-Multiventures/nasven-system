/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Bus — transactional outbox (no external broker, no lock-in)
 *
 * Producers write one row per domain event; the dispatcher claims a batch with
 * SKIP LOCKED, runs the matching policies, and marks the row done. Retries use
 * a squared backoff and end in DEAD after max_attempts.
 */

import crypto from 'crypto';
import { db } from '../db/pool';
import type { EnqueueEventInput, OutboxEvent } from './event.types';

export class EventBus {
  /** Records an event. Never throws into the caller's request path. */
  public static async enqueue(input: EnqueueEventInput): Promise<void> {
    try {
      await db.query(
        `INSERT INTO event_outbox (id, org_id, event_type, entity_type, entity_id, payload)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          crypto.randomUUID(),
          input.orgId,
          input.eventType,
          input.entityType || null,
          input.entityId || null,
          input.payload || {},
        ]
      );
    } catch (err: any) {
      // NOTE: after PR #110 merges, route this through core/observability/logger.
      console.error('[NASVEN-AI-STAFF] event_enqueue_failed', {
        event_type: input.eventType,
        org_id: input.orgId,
        error: err?.message || 'unknown error',
      });
    }
  }

  /** Claims a batch of due events for this worker. */
  public static async claimBatch(limit = 20): Promise<OutboxEvent[]> {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const res = await db.query(
      `UPDATE event_outbox
          SET status = 'RUNNING', attempts = attempts + 1
        WHERE id IN (
          SELECT id FROM event_outbox
           WHERE status = 'PENDING' AND next_retry_at <= CURRENT_TIMESTAMP
           ORDER BY created_at
           LIMIT ${safeLimit}
           FOR UPDATE SKIP LOCKED
        )
        RETURNING *`
    );
    return res.rows as OutboxEvent[];
  }

  public static async markDone(id: string): Promise<void> {
    await db.query(
      `UPDATE event_outbox
          SET status = 'DONE', processed_at = CURRENT_TIMESTAMP, last_error = NULL
        WHERE id = $1`,
      [id]
    );
  }

  /** Failed handling: retry with squared backoff, or park it as DEAD. */
  public static async markFailed(id: string, error: string): Promise<void> {
    await db.query(
      `UPDATE event_outbox
          SET status = CASE WHEN attempts >= max_attempts THEN 'DEAD' ELSE 'PENDING' END,
              last_error = $2,
              next_retry_at = CURRENT_TIMESTAMP + (INTERVAL '1 minute' * attempts * attempts)
        WHERE id = $1`,
      [id, error.slice(0, 500)]
    );
  }
}
