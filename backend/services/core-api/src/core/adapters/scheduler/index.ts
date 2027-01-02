/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler adapter contract (Rule 18 §2)
 *
 * The VPS can hold a long-lived timer, so the interface is simply
 * `start(job)` / `stop()`. Workers cannot: an isolate is torn down between
 * requests and Cron's minimum interval is 60 seconds, so the Workers
 * implementation does nothing and the platform drives the same job instead —
 * `scheduled` and `queue` in worker.ts both call EventDispatcher.tick().
 * Request-based Cloud Run also uses the external adapter: no timer can be
 * relied on between HTTP requests. The existing authenticated cron endpoint
 * permits a managed scheduler to drive the same tick.
 *
 * Consequence, stated plainly: on the VPS the outbox is swept every
 * EVENT_DISPATCH_INTERVAL_MS (5s by default); on Workers it is swept once a
 * minute by the cron trigger. Same code, different cadence, no rewrite.
 */

import { env } from '../../config/env';
import { isCloudRun, resolveInProcessScheduler, warnInProcessScheduler } from '../../config/env.scheduler';
import { NodeSchedulerAdapter } from './scheduler.node';
import { WorkersSchedulerAdapter } from './scheduler.workers';

export type ScheduledJob = () => Promise<unknown>;

export interface SchedulerAdapter {
  start(job: ScheduledJob): void;
  stop(): void;
  /** True when the runtime runs the job itself (cron/queue) rather than us. */
  readonly externallyDriven: boolean;
}

let adapter: SchedulerAdapter | null = null;

/** The single place the scheduler is chosen (Rule 18 §5.3). */
export function getSchedulerAdapter(): SchedulerAdapter {
  if (!adapter) {
    // Workers and Cloud Run never hold a timer. Elsewhere IN_PROCESS_SCHEDULER decides
    // (default on, so today's VPS behaviour is unchanged; unknown value = off).
    const decision = resolveInProcessScheduler(env.RUNTIME === 'workers' || env.PLATFORM === 'cloud-run' || isCloudRun());
    warnInProcessScheduler(decision);
    adapter = decision.enabled ? new NodeSchedulerAdapter() : new WorkersSchedulerAdapter();
  }
  return adapter;
}

/** Test seam. */
export function setSchedulerAdapter(next: SchedulerAdapter | null): void {
  adapter = next;
}
