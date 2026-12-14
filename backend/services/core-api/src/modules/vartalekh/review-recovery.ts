/**
 * Self-healing pass for VartaLekh AI auto-review.
 *
 * The review itself is fire-and-forget inside the API process: a submission
 * that predates the pending-review gate fix, or one whose review was lost to
 * a restart/redeploy, used to sit in 'Pending Review' forever (no cron ever
 * retried it). The first dashboard read after a process start re-schedules a
 * review for up to five stale posts.
 *
 * One pass per process keeps AI usage bounded even while the provider itself
 * is down (those posts correctly stay in the human queue).
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { schedulePostAutoReview } from './ai-review.service';

/** Ignore just-submitted posts: their in-process review is already queued. */
const STALE_SECONDS = 120;
const MAX_PER_SWEEP = 5;

let sweptThisProcess = false;

export async function recoverStuckPostReviews(): Promise<void> {
  // The mock DB ignores WHERE clauses, so the sweep is meaningless in tests.
  if (sweptThisProcess || env.NODE_ENV === 'test') return;
  sweptThisProcess = true;
  try {
    const res = await db.query(
      `SELECT id, title, content FROM vartalekh_posts
       WHERE status = 'Pending Review' AND scheduled_at IS NULL
         AND updated_at <= NOW() - ($1::int * INTERVAL '1 second')
       ORDER BY updated_at ASC LIMIT ${MAX_PER_SWEEP}`,
      [STALE_SECONDS]
    );
    for (const row of res.rows as Array<Record<string, unknown>>) {
      schedulePostAutoReview(String(row.id), String(row.title ?? ''), String(row.content ?? ''));
    }
  } catch {
    // A recovery pass must never break the dashboard it piggybacks on.
  }
}
