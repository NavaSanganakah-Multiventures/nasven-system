/**
 * Bounded atomic drain of the retired, side-effect-free policy outbox.
 * Do not reuse this for payments, messages, AI jobs or external tool execution.
 * A killed replica before commit leaves PENDING; after commit a retry skips DONE.
 */
type DrainQuery = (sql: string, params: unknown[]) => Promise<{ rows: { id: string }[] }>;

export const DRAIN_RETIRED_EVENTS_SQL = `
UPDATE event_outbox
   SET status = 'DONE', attempts = attempts + 1,
       processed_at = CURRENT_TIMESTAMP, last_error = NULL
 WHERE id IN (
   SELECT id FROM event_outbox
    WHERE status = 'PENDING' AND next_retry_at <= CURRENT_TIMESTAMP
    ORDER BY created_at, id
    LIMIT $1
    FOR UPDATE SKIP LOCKED
 )
 RETURNING id
`;

export async function drainRetiredEvents(q: DrainQuery, limit = 20): Promise<string[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('Invalid retired outbox drain limit');
  }
  const result = await q(DRAIN_RETIRED_EVENTS_SQL, [limit]);
  return result.rows.map(row => row.id);
}
