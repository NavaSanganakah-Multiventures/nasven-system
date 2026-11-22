/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler adapter — node-vps runtime (Rule 18 §2)
 *
 * The behaviour that ships today: one `setInterval` loop, unref'd so it never
 * holds the process open on its own, guarded against overlapping passes by the
 * job itself. Moved here verbatim from event.dispatcher.ts.
 */

import { env } from '../../config/env';
import type { ScheduledJob, SchedulerAdapter } from './index';

export class NodeSchedulerAdapter implements SchedulerAdapter {
  private timer: ReturnType<typeof setInterval> | null = null;
  public readonly externallyDriven = false;

  public start(job: ScheduledJob): void {
    if (this.timer) return;
    const intervalMs = Math.max(env.EVENT_DISPATCH_INTERVAL_MS, 1000);

    this.timer = setInterval(() => {
      void job();
    }, intervalMs);

    if (typeof this.timer.unref === 'function') this.timer.unref();
    console.log(`[NASVEN-SCHEDULER] interval job started every ${intervalMs}ms`);
  }

  public stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
