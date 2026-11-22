/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler adapter — workers runtime (Rule 18 §2)
 *
 * Deliberately does nothing. A Worker isolate is torn down between requests, so
 * a long-lived timer cannot exist; and Cron's minimum interval is 60 seconds,
 * so the platform's scheduler is the only honest clock here.
 *
 * The same job still runs: worker.ts calls EventDispatcher.tick() from both the
 * `scheduled` handler (cron, every minute) and the `queue` consumer.
 */

import type { ScheduledJob, SchedulerAdapter } from './index';

export class WorkersSchedulerAdapter implements SchedulerAdapter {
  public readonly externallyDriven = true;

  public start(job: ScheduledJob): void {
    // Not an error: the cron trigger and the queue consumer drive this job.
    console.log(
      '[NASVEN-SCHEDULER] in-process timer not used on Workers — ' +
        'the cron trigger and the queue consumer call the job instead.'
    );
    void job;
  }

  public stop(): void {
    // Nothing to clear.
  }
}
