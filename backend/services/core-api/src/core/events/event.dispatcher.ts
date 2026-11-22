/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Dispatcher — turns domain events into policy runs
 *
 * Phase 0 scope: on every claimed event the dispatcher matches the org's ACTIVE
 * event-triggered policies, writes a `policy_runs` row and records the action it
 * *would* take in `agent_actions` (status PENDING_APPROVAL). Message sending is
 * Phase 1 — nothing leaves the platform from this loop yet.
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
import { PolicyService } from '../../modules/ai-staff/policy.service';
import { AutonomyService } from '../../modules/ai-staff/autonomy.service';
import { PolicyExecutor } from '../../modules/ai-staff/policy.executor';
import type { OutboxEvent } from './event.types';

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

  /** One pass over the outbox. Safe to call directly from tests. */
  public static async tick(): Promise<TickResult> {
    const result: TickResult = { claimed: 0, matched: 0, blocked: 0, failed: 0 };
    if (this.running) return result; // no overlapping passes
    this.running = true;

    try {
      const counter = metrics.counter(
      'nasven_ai_policy_runs_total',
      'AI Staff policy runs triggered by internal events',
      ['outcome']
    );
    const events = await EventBus.claimBatch(20);
      result.claimed = events.length;

      for (const event of events) {
        try {
          const outcome = await this.handle(event);
          if (outcome === 'blocked') result.blocked++;
          else result.matched += outcome;
          await EventBus.markDone(event.id);
          counter.inc({ outcome: outcome === 'blocked' ? 'blocked' : 'matched' });
        } catch (err: any) {
          result.failed++;
          await EventBus.markFailed(event.id, err?.message || 'handler failed');
          counter.inc({ outcome: 'failed' });
          logger.error('event_handle_failed', {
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

  /** Returns the number of executed policies, or 'blocked' when AI Staff is paused. */
  private static async handle(event: OutboxEvent): Promise<number | 'blocked'> {
    const settings = await AutonomyService.getSettings(event.org_id);
    const policies = await PolicyService.activePoliciesForEvent(event.org_id, event.event_type);

    let matchedCount = 0;

    if (settings.kill_switch) {
      for (const policy of policies) {
        await PolicyService.recordRun(event.org_id, policy.policy_id, 'EVENT', 'BLOCKED', 0, 0, 'kill switch on');
      }
      return 'blocked';
    }

    for (const policy of policies) {
      // One execution per matching policy: dry-run, caps, quiet hours, then
      // ledger + approval. Sending is slice 2; READY is the hand-off point.
      matchedCount++;
      try {
        const policyBody =
          typeof policy.policy === 'string' ? JSON.parse(policy.policy) : policy.policy;
        await PolicyExecutor.execute(event.org_id, policyBody, policy.policy_id, 'EVENT', {
          sourceEventId: event.id,
        });
      } catch (err: any) {
        // One broken policy must not fail the whole event (the others still run).
        logger.error('policy_execution_failed', {
          org_id: event.org_id,
          policy_id: policy.policy_id,
          event_id: event.id,
          error: err?.message || 'unknown error',
        });
      }
    }

    return matchedCount;
  }
}
