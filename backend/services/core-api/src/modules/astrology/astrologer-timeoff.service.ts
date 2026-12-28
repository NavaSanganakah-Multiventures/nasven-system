/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — date-specific time off (holidays/leaves).
 *
 * Replaces the whole set atomically, mirroring replaceWeeklySlots. The
 * parser lives here so astrologers.validation.ts stays under Rule 12.
 */

import { db } from '../../core/db/pool';
import { isValidIsoDate } from './consultations.controller';
import type { AstrologerTimeOffRow } from './astrologers.types';
import type { ParseResult } from './astrologers.validation';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface TimeOffInput {
  offDate: string;
  reason: string | null;
}

export function parseTimeOffInput(body: unknown): ParseResult<TimeOffInput[]> {
  const b = (body || {}) as Record<string, unknown>;
  const raw = b.timeOff;
  if (!Array.isArray(raw) || raw.length > 60) {
    return { ok: false, code: 'INVALID_TIME_OFF', message: 'timeOff must be a list of at most 60 dates.' };
  }
  const seen = new Set<string>();
  const items: TimeOffInput[] = [];
  for (const entry of raw) {
    const e = (entry || {}) as Record<string, unknown>;
    const offDate = typeof e.offDate === 'string' ? e.offDate.trim() : '';
    if (!DATE_RE.test(offDate) || !isValidIsoDate(offDate)) {
      return { ok: false, code: 'INVALID_DATE', message: 'offDate must be a valid YYYY-MM-DD date.' };
    }
    if (seen.has(offDate)) {
      return { ok: false, code: 'DUPLICATE_DATE', message: 'Duplicate offDate entries are not allowed.' };
    }
    seen.add(offDate);
    const reason = typeof e.reason === 'string' ? e.reason.trim().slice(0, 200) : '';
    items.push({ offDate, reason: reason || null });
  }
  return { ok: true, value: items };
}

export async function listOwnTimeOff(
  orgId: string,
  astrologerId: string
): Promise<AstrologerTimeOffRow[]> {
  const res = await db.query<AstrologerTimeOffRow>(
    `SELECT * FROM astrologer_time_off
      WHERE org_id = $1 AND astrologer_id = $2
      ORDER BY off_date ASC
      LIMIT 366`,
    [orgId, astrologerId]
  );
  return res.rows;
}

export async function replaceTimeOff(
  orgId: string,
  astrologerId: string,
  items: TimeOffInput[]
): Promise<AstrologerTimeOffRow[]> {
  const del = (q: (text: string, params?: unknown[]) => Promise<unknown>) =>
    q(`DELETE FROM astrologer_time_off WHERE org_id = $1 AND astrologer_id = $2`, [
      orgId,
      astrologerId,
    ]);

  const insert = (
    q: (text: string, params?: unknown[]) => Promise<unknown>,
    item: TimeOffInput
  ) =>
    q(
      `INSERT INTO astrologer_time_off (org_id, astrologer_id, off_date, reason)
       VALUES ($1, $2, $3::date, $4)`,
      [orgId, astrologerId, item.offDate, item.reason]
    );

  if (db.isMock) {
    const q = (text: string, params?: unknown[]) => db.query(text, params);
    await del(q);
    for (const item of items) {
      await insert(q, item);
    }
  } else {
    await db.transaction(async (q) => {
      await del(q);
      for (const item of items) {
        await insert(q, item);
      }
    });
  }
  return listOwnTimeOff(orgId, astrologerId);
}
