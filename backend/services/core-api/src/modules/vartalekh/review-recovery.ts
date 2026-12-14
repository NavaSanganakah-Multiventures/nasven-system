/**
 * Self-healing pass for VartaLekh AI auto-review.
 *
 * The review itself is fire-and-forget inside the API process: a submission
 * that predates the pending-review gate fix, or one whose review was lost to
 * a restart/redeploy, would sit in 'Pending Review' forever (no cron ever
 * retried it). Public and dashboard reads run this cheap, throttled query and
 * re-schedule a review for up to five stale posts.
 *
 * Bounded on purpose:
 *  - at most one sweep every few minutes, so traffic cannot amplify AI calls;
 *  - `ai_reviewed_at IS NULL` means each post gets AT MOST ONE recovery
 *    attempt — a provider outage is recorded there, so posts stay in the
 *    human queue instead of burning AI quota every sweep;
 *  - the mock DB ignores WHERE clauses, so tests skip the sweep entirely.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { schedulePostAutoReview } from './ai-review.service';

/** Ignore just-submitted posts: their in-process review is already queued. */
const STALE_SECONDS = 120;
const MAX_PER_SWEEP = 5;
const SWEEP_INTERVAL_MS = 5 * 60_000;

let lastSweepMs = 0;

export async function recoverStuckPostReviews(): Promise<void> {
  if (env.NODE_ENV === 'test') return;
  const now = Date.now();
  if (now - lastSweepMs < SWEEP_INTERVAL_MS) return;
  lastSweepMs = now;
  try {
    // A Pending Review post holds no schedule (authors cannot self-schedule).
    // Legacy rows kept the requested future time, which blocked approval.
    await db.query(
      "UPDATE vartalekh_posts SET scheduled_at = NULL WHERE status = 'Pending Review' AND scheduled_at IS NOT NULL"
    );
    const res = await db.query(
      `SELECT id, title, content FROM vartalekh_posts
       WHERE status = 'Pending Review' AND scheduled_at IS NULL
         AND ai_reviewed_at IS NULL
         AND updated_at <= NOW() - ($1::int * INTERVAL '1 second')
       ORDER BY updated_at ASC LIMIT ${MAX_PER_SWEEP}`,
      [STALE_SECONDS]
    );
    for (const row of res.rows as Array<Record<string, unknown>>) {
      schedulePostAutoReview(String(row.id), String(row.title ?? ''), String(row.content ?? ''));
    }
  } catch {
    // A recovery pass must never break the read it piggybacks on.
  }
}
