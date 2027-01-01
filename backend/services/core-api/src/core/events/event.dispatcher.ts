/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Dispatcher — transactional outbox drain loop
 *
 * Phase D1: event-triggered AI Staff policy execution is retired together with
 * the non-Vedic modules that produced those events. The dispatcher atomically
 * completes due outbox rows, but it no longer imports
 * `ai-staff` or writes `policy_runs` / `agent_actions`.
 *
 * Rule 18: the clock is not this file's business. On the VPS the scheduler
 * adapter holds a setInterval; on Workers the cron trigger and the queue
 * consumer call tick(). The retired drain uses one SQL statement; separately
 * scheduled Cowork tasks still need their own durable recovery guarantees.
 */

import { EventBus } from './event.bus';
import { CoworkScheduler } from '../../modules/cowork/cowork-scheduler';
import { getSchedulerAdapter } from '../adapters/scheduler';
import { logger } from '../observability/logger';
import { metrics } from '../observability/metrics.registry';

export interface TickResult {
  claimed: number;
  matched: number;
  blocked: number;
  failed: number;
}

export class EventDispatcher {
  private static running = false;

  /** Hands the loop to the runtime's scheduler; does nothing on Workers. */
  public static start(): void {
    const scheduler = getSchedulerAdapter();
    scheduler.start(() => this.tick());
    logger.info('event_dispatcher_started', { externally_driven: scheduler.externallyDriven });
  }

  public static stop(): void {
    getSchedulerAdapter().stop();
    this.running = false;
  }

  /**
   * One pass over the outbox. Safe to call directly from tests.
   * `matched` and `blocked` stay in the result for caller compatibility; they
   * are always zero now that no policy engine is attached.
   */
  public static async tick(): Promise<TickResult> {
    const result: TickResult = { claimed: 0, matched: 0, blocked: 0, failed: 0 };
    if (this.running) return result; // no overlapping passes
    this.running = true;

    try {
      const counter = metrics.counter(
        'nasven_event_outbox_drained_total',
        'Outbox events drained without AI Staff policy execution',
        ['outcome']
      );
      try {
        const events = await EventBus.drainBatch(20);
        result.claimed = events;
        if (events > 0) counter.inc({ outcome: 'drained' }, events);
      } finally {
        // Cowork schedules are independent of the retired drain. Attempt their
        // tick even on drain failure, then propagate the original failure so
        // external callers can retry rather than reporting a successful drain.
        try {
          await CoworkScheduler.tick();
        } catch (err: any) {
          logger.error('cowork_scheduler_tick_failed', {
            error: err?.message || 'unknown error',
          });
        }
      }
    } finally {
      this.running = false;
    }

    return result;
  }
}
