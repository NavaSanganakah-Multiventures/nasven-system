/**
 * NASVEN VartaLekh scheduled-post promotion (lazy, no cron dependency):
 * public/dashboard reads first flip due Scheduled posts to Published with
 * published_at = scheduled_at. One indexed UPDATE; no-op when nothing due.
 */

import { db } from '../../core/db/pool';

export async function promoteDueScheduledPosts(): Promise<void> {
  await db.query(
    `UPDATE vartalekh_posts
     SET status = 'Published', published_at = COALESCE(scheduled_at, CURRENT_TIMESTAMP),
         scheduled_at = NULL, updated_at = CURRENT_TIMESTAMP
     WHERE status = 'Scheduled' AND scheduled_at IS NOT NULL AND scheduled_at <= CURRENT_TIMESTAMP`
  );
}

/** Parse an ISO datetime; returns a Date only when valid, else null. */
export function parseScheduledAt(value: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
