/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler adapter — externally driven runtimes (Rule 18 §2)
 *
 * Deliberately does nothing. A Worker isolate is torn down between requests, so
 * a long-lived timer cannot exist; and Cron's minimum interval is 60 seconds,
 * so the platform's scheduler is the only honest clock here.
 *
 * On Workers, scheduled/queue handlers invoke the tick. On request-based
 * Cloud Run, an authenticated external HTTP trigger must invoke it instead.
 * Neither runtime depends on a timer surviving between requests.
 */

import type { ScheduledJob, SchedulerAdapter } from './index';

export class WorkersSchedulerAdapter implements SchedulerAdapter {
  public readonly externallyDriven = true;

  public start(job: ScheduledJob): void {
    // An external authenticated trigger drives this job.
    console.log(
      '[NASVEN-SCHEDULER] in-process timer disabled; external trigger required.'
    );
    void job;
  }

  public stop(): void {
    // Nothing to clear.
  }
}
