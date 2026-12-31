/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork schedule runner. No timer of its own (Rule 18): EventDispatcher
 * calls tick() on the Node interval and on Workers cron/queue. Throttled
 * in-process to ~25s so the dispatcher's 5s cadence does not hammer the DB.
 *
 * Multi-instance safety: a due schedule is claimed by stamping last_run_at
 * for the evaluated minute; only the tick that wins the UPDATE runs it.
 * Missed firings (service down) are not replayed.
 */

import { db } from '../../core/db/pool';
import { logger } from '../../core/observability/logger';
import { createConversation, touchConversation } from './cowork.service';
import { sendConversationMessage } from './cowork-langgraph';
import { isScheduleDue } from './cowork-cron';
import { resolveTimezone } from '../../core/time/org-clock';
import { recordUsage } from './cowork-usage.service';

interface DueRow {
  id: string;
  user_id: string;
  name: string;
  prompt: string;
  cron_expr: string;
  last_run_at: string | Date | null;
}

const MAX_RUNS_PER_TICK = 10;
const MAX_RUNS_PER_USER_PER_TICK = 3;
const MIN_TICK_INTERVAL_MS = 25_000;

export class CoworkScheduler {
  private static running = false;
  private static lastTickAtMs = 0;

  public static async tick(force = false): Promise<{ ran: number }> {
    const nowMs = Date.now();
    if (!force && CoworkScheduler.lastTickAtMs > 0) {
      // Minute-aware throttle: repeated ticks inside the same minute are
      // skipped, but a tick landing in a NEW minute always runs — so a
      // Workers queue tick just before the minute cannot starve the cron.
      const sameMinute =
        Math.floor(nowMs / 60000) === Math.floor(CoworkScheduler.lastTickAtMs / 60000);
      if (sameMinute && nowMs - CoworkScheduler.lastTickAtMs < MIN_TICK_INTERVAL_MS) {
        return { ran: 0 };
      }
    }
    if (CoworkScheduler.running) return { ran: 0 };
    CoworkScheduler.lastTickAtMs = nowMs;
    CoworkScheduler.running = true;
    let ran = 0;
    let attempted = 0;
    try {
      const now = new Date();
      const tz = resolveTimezone();
      const evaluatedMinute = new Date(now);
      evaluatedMinute.setSeconds(0, 0);
      const rows = (
        await db.query<DueRow>(
          `SELECT id, user_id, name, prompt, cron_expr, last_run_at
           FROM cowork_schedules
           WHERE enabled = TRUE
           ORDER BY last_run_at ASC NULLS FIRST
           LIMIT 200`
        )
      ).rows;
      const perUser = new Map<string, number>();
      for (const schedule of rows) {
        if (attempted >= MAX_RUNS_PER_TICK) break;
        if ((perUser.get(schedule.user_id) ?? 0) >= MAX_RUNS_PER_USER_PER_TICK) continue;
        if (!isScheduleDue(schedule.cron_expr, now, schedule.last_run_at, tz)) continue;
        // Atomic claim bound to the evaluated minute (no boundary double-run).
        const claimed = (
          await db.query<{ id: string }>(
            `UPDATE cowork_schedules
             SET last_run_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND user_id = $2
               AND (last_run_at IS NULL
                    OR date_trunc('minute', last_run_at) < $3)
             RETURNING id`,
            [schedule.id, schedule.user_id, evaluatedMinute.toISOString()]
          )
        ).rows;
        if (!claimed.length) continue;
        // A claimed attempt consumes the tick budget even if create/run fails.
        attempted++;
        perUser.set(schedule.user_id, (perUser.get(schedule.user_id) ?? 0) + 1);
        try {
          const conversation = await createConversation(schedule.user_id, null);
          await sendConversationMessage(conversation, schedule.prompt);
          await touchConversation(schedule.user_id, conversation.id, schedule.name);
          await recordUsage({
            userId: schedule.user_id,
            eventType: 'schedule_fired',
            conversationId: conversation.id,
            graphId: conversation.graph_id,
            metadata: { scheduleId: schedule.id, scheduleName: schedule.name },
          });
          ran++;
        } catch (err) {
          logger.error('cowork_schedule_run_failed', {
            schedule_id: schedule.id,
            error: err instanceof Error ? err.message : 'unknown error',
          });
        }
      }
    } catch (err) {
      logger.error('cowork_scheduler_tick_failed', {
        error: err instanceof Error ? err.message : 'unknown error',
      });
    } finally {
      CoworkScheduler.running = false;
    }
    return { ran };
  }
}
