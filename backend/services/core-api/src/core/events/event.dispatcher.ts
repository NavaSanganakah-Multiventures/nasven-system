/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Dispatcher — transactional outbox drain loop
 *
 * Phase D1: event-triggered AI Staff policy execution is retired together with
 * the non-Vedic modules that produced those events. The dispatcher still claims
 * and completes outbox rows so the queue never grows, but it no longer imports
 * `ai-staff` or writes `policy_runs` / `agent_actions`.
 *
 * Rule 18: the clock is not this file's business. On the VPS the scheduler
 * adapter holds a setInterval; on Workers the cron trigger and the queue
 * consumer call tick(). State lives in PostgreSQL, so a restart — or an isolate
 * being recycled — never loses an event.
 */

import { EventBus } from './event.bus';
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
      // Deprecated alias: keeps the retired AI-staff series name visible for one
      // release so external dashboards do not silently go blank. Removed in D3.
      const legacyCounter = metrics.counter(
        'nasven_ai_policy_runs_total',
        'Deprecated: outbox events drained after AI Staff policy retirement',
        ['outcome']
      );
      const events = await EventBus.claimBatch(20);
      result.claimed = events.length;

      for (const event of events) {
        try {
          await EventBus.markDone(event.id);
          counter.inc({ outcome: 'drained' });
          legacyCounter.inc({ outcome: 'retired_no_policy' });
        } catch (err: any) {
          result.failed++;
          await EventBus.markFailed(event.id, err?.message || 'drain failed');
          counter.inc({ outcome: 'failed' });
          legacyCounter.inc({ outcome: 'failed' });
          logger.error('event_drain_failed', {
            event_id: event.id,
            event_type: event.event_type,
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
