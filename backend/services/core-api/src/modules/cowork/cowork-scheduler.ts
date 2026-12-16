/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork schedule runner — mirrors EventDispatcher.start/stop/tick:
 * a 30s in-process ticker (Node/VPS) plus an exported tick() for the
 * Workers cron/queue entry. The shared scheduler adapter has a single
 * timer (already used by EventDispatcher), so this module owns its own.
 *
 * Multi-instance safety: a due schedule is claimed by stamping
 * last_run_at in the same minute; only the tick that wins the UPDATE
 * actually runs it. Missed firings (service down) are not replayed.
 */

import { db } from '../../core/db/pool';
import * as svc from './cowork.service';
import { isScheduleDue } from './cowork-cron';

interface DueRow {
  id: string;
  user_id: string;
  name: string;
  prompt: string;
  cron_expr: string;
  last_run_at: string | Date | null;
}

const MAX_RUNS_PER_TICK = 10;

export class CoworkScheduler {
  private static timer: ReturnType<typeof setInterval> | null = null;
  private static running = false;

  public static start(intervalMs = 30000): void {
    if (CoworkScheduler.timer) return;
    CoworkScheduler.timer = setInterval(() => {
      void CoworkScheduler.tick();
    }, Math.max(intervalMs, 1000));
    CoworkScheduler.timer.unref?.();
  }

  public static stop(): void {
    if (CoworkScheduler.timer) {
      clearInterval(CoworkScheduler.timer);
      CoworkScheduler.timer = null;
    }
  }

  public static async tick(): Promise<{ ran: number }> {
    if (CoworkScheduler.running) return { ran: 0 };
    CoworkScheduler.running = true;
    let ran = 0;
    try {
      const now = new Date();
      const rows = (
        await db.query<DueRow>(
          `SELECT id, user_id, name, prompt, cron_expr, last_run_at
           FROM cowork_schedules
           WHERE enabled = TRUE
           ORDER BY last_run_at ASC NULLS FIRST
           LIMIT 200`
        )
      ).rows;
      for (const schedule of rows) {
        if (ran >= MAX_RUNS_PER_TICK) break;
        if (!isScheduleDue(schedule.cron_expr, now, schedule.last_run_at)) continue;
        // Atomic claim: stamp this minute; only the winner runs it.
        const claimed = (
          await db.query<{ id: string }>(
            `UPDATE cowork_schedules
             SET last_run_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND user_id = $2
               AND (last_run_at IS NULL
                    OR date_trunc('minute', last_run_at) < date_trunc('minute', CURRENT_TIMESTAMP))
             RETURNING id`,
            [schedule.id, schedule.user_id]
          )
        ).rows;
        if (!claimed.length) continue;
        try {
          const conversation = await svc.createConversation(schedule.user_id, null);
          await svc.sendConversationMessage(conversation, schedule.prompt);
          await svc.touchConversation(schedule.user_id, conversation.id, schedule.name);
          ran++;
        } catch (err) {
          console.error(
            '[cowork-scheduler] run failed',
            schedule.id,
            err instanceof Error ? err.message : 'unknown error'
          );
        }
      }
    } catch (err) {
      console.error(
        '[cowork-scheduler] tick failed',
        err instanceof Error ? err.message : 'unknown error'
      );
    } finally {
      CoworkScheduler.running = false;
    }
    return { ran };
  }
}
