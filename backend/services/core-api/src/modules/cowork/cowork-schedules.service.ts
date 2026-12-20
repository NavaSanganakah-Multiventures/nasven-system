/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork scheduled tasks — cron validated (well-formed, >=15min interval)
 * and per-user capped; firing in cowork-scheduler.ts.
 */

import { db } from '../../core/db/pool';
import { CoworkError, CoworkScheduleRow } from './cowork.types';
import { cronExpressionValid, cronMinIntervalOk } from './cowork-cron';

const MAX_SCHEDULES_PER_USER = 50;

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

function assertCronUsable(expr: string): void {
  if (!cronExpressionValid(expr)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'cron अभिव्यक्ति अमान्य है (5 क्षेत्र: मिनट घंटा दिन महीना वार)');
  }
  if (!cronMinIntervalOk(expr)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'चालन अंतराल कम से कम 15 मिनट होना चाहिए');
  }
}

export async function listSchedules(userId: string): Promise<CoworkScheduleRow[]> {
  return q<CoworkScheduleRow>(
    'SELECT * FROM cowork_schedules WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
}

export async function createSchedule(
  userId: string,
  input: { name: string; prompt: string; cronExpr: string; enabled?: boolean }
): Promise<CoworkScheduleRow> {
  assertCronUsable(input.cronExpr);
  const count = await q<{ c: number }>(
    'SELECT COUNT(*)::int AS c FROM cowork_schedules WHERE user_id = $1',
    [userId]
  );
  if ((count[0]?.c ?? 0) >= MAX_SCHEDULES_PER_USER) {
    throw new CoworkError(409, 'LIMIT_EXCEEDED', `नियत कार्य सीमा पूर्ण है (अधिकतम ${MAX_SCHEDULES_PER_USER})`);
  }
  const rows = await q<CoworkScheduleRow>(
    `INSERT INTO cowork_schedules (user_id, name, prompt, cron_expr, enabled)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [userId, input.name, input.prompt, input.cronExpr, input.enabled ?? true]
  );
  return rows[0];
}

export async function getSchedule(userId: string, id: string): Promise<CoworkScheduleRow> {
  const rows = await q<CoworkScheduleRow>(
    'SELECT * FROM cowork_schedules WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'निर्धारित कार्य नहीं मिला');
  return rows[0];
}

export async function updateSchedule(
  userId: string,
  id: string,
  patch: { name?: string; prompt?: string; cronExpr?: string; enabled?: boolean }
): Promise<CoworkScheduleRow> {
  await getSchedule(userId, id);
  if (patch.cronExpr !== undefined) assertCronUsable(patch.cronExpr);
  const map: Record<string, string> = {
    name: 'name',
    prompt: 'prompt',
    cronExpr: 'cron_expr',
    enabled: 'enabled',
  };
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const key of Object.keys(map) as Array<keyof typeof patch>) {
    if (patch[key] !== undefined) {
      params.push(patch[key]);
      sets.push(`${map[key]} = $${params.length}`);
    }
  }
  if (!sets.length) return getSchedule(userId, id);
  sets.push('updated_at = CURRENT_TIMESTAMP');
  params.push(id, userId);
  const rows = await q<CoworkScheduleRow>(
    `UPDATE cowork_schedules SET ${sets.join(', ')} WHERE id = $${params.length - 1} AND user_id = $${params.length} RETURNING *`,
    params
  );
  return rows[0];
}

export async function deleteSchedule(userId: string, id: string): Promise<void> {
  const rows = await q<{ id: string }>(
    'DELETE FROM cowork_schedules WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (!rows.length) throw new CoworkError(404, 'NOT_FOUND', 'निर्धारित कार्य नहीं मिला');
}

export async function markScheduleRun(userId: string, id: string): Promise<void> {
  await q(
    'UPDATE cowork_schedules SET last_run_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
}

/**
 * Atomic claim for "run now": stamps last_run_at only when the schedule has
 * not run in the last minute, so two parallel clicks cannot both start a run
 * (the old read-then-run check raced). Returns false when already running.
 */
export async function claimScheduleRun(userId: string, id: string): Promise<boolean> {
  const rows = await q<{ id: string }>(
    `UPDATE cowork_schedules SET last_run_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND user_id = $2
       AND (last_run_at IS NULL OR last_run_at < CURRENT_TIMESTAMP - INTERVAL '1 minute')
     RETURNING id`,
    [id, userId]
  );
  return rows.length > 0;
}

/** Releases a claim after a failed run so the user can retry immediately. */
export async function releaseScheduleRun(userId: string, id: string, previous: string | Date | null): Promise<void> {
  await q(
    'UPDATE cowork_schedules SET last_run_at = $3 WHERE id = $1 AND user_id = $2',
    [id, userId, previous]
  );
}
