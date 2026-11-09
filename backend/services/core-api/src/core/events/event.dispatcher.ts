/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Internal Event Dispatcher — turns domain events into policy runs
 *
 * Phase 0 scope: on every claimed event the dispatcher matches the org's ACTIVE
 * event-triggered policies, writes a `policy_runs` row and records the action it
 * *would* take in `agent_actions` (status PENDING_APPROVAL). Message sending is
 * Phase 1 — nothing leaves the platform from this loop yet.
 *
 * A single in-process loop keeps the deployment simple (PM2 fork mode, no extra
 * service); state lives in PostgreSQL, so a restart never loses an event.
 */

import { EventBus } from './event.bus';
import { logger } from '../observability/logger';
import { metrics } from '../observability/metrics.registry';
import { PolicyService } from '../../modules/ai-staff/policy.service';
import { AutonomyService } from '../../modules/ai-staff/autonomy.service';
import { ActionLedger } from '../../modules/ai-staff/action.ledger';
import type { OutboxEvent } from './event.types';

export interface TickResult {
  claimed: number;
  matched: number;
  blocked: number;
  failed: number;
}

const INTERVAL_MS = Number(process.env.EVENT_DISPATCH_INTERVAL_MS || 5000);

export class EventDispatcher {
  private static timer: ReturnType<typeof setInterval> | null = null;
  private static running = false;

  public static start(intervalMs = INTERVAL_MS): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.tick();
    }, Math.max(intervalMs, 1000));
    if (typeof this.timer.unref === 'function') this.timer.unref();
    logger.info('event_dispatcher_started', { interval_ms: intervalMs });
  }

  public static stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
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

  /** Returns the number of matched policies, or 'blocked' when AI Staff is paused. */
  private static async handle(event: OutboxEvent): Promise<number | 'blocked'> {
    const settings = await AutonomyService.getSettings(event.org_id);
    const policies = await PolicyService.activePoliciesForEvent(event.org_id, event.event_type);

    if (settings.kill_switch) {
      for (const policy of policies) {
        await PolicyService.recordRun(event.org_id, policy.policy_id, 'EVENT', 'BLOCKED', 0, 0, 'kill switch on');
      }
      return 'blocked';
    }

    for (const policy of policies) {
      const run = await PolicyService.recordRun(event.org_id, policy.policy_id, 'EVENT', 'DONE', 1, 0);
      await ActionLedger.recordAction({
        orgId: event.org_id,
        policyId: policy.policy_id,
        runId: run?.run_id || null,
        tool: policy.policy.action.tool,
        entityType: event.entity_type,
        entityId: event.entity_id,
        status: 'PENDING_APPROVAL',
        autonomy: policy.policy.autonomy,
        payload: { phase: 0, reason: 'dispatch not enabled yet', event_id: event.id },
      });
    }

    return policies.length;
  }
}
