/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Bus — transactional outbox (no external broker, no lock-in)
 *
 * Producers record legacy domain events; policy execution was retired.
 * A bounded atomic drain completes due rows without an intermediate claim.
 */

import crypto from 'crypto';
import { db } from '../db/pool';
import { logger } from '../observability/logger';
import type { EnqueueEventInput } from './event.types';
import { drainRetiredEvents } from './event.drain';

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
      logger.error('event_enqueue_failed', {
        event_type: input.eventType,
        org_id: input.orgId,
        error: err?.message || 'unknown error',
      });
    }
  }

  /** Only the retired, side-effect-free policy outbox; not a general job queue. */
  public static async drainBatch(limit = 20): Promise<number> {
    return (await drainRetiredEvents((sql, params) => db.query(sql, params), limit)).length;
  }
}
