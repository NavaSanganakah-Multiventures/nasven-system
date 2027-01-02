/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * PostgreSQL store for the QuickML ledger (table quickml_usage_ledger, migration 0114).
 * A transaction-scoped advisory lock serializes reservations across instances.
 * Days and months are UTC and computed in SQL so app clocks cannot skew caps.
 */

import { db } from '../../../core/db/pool';
import type { LedgerStore, LedgerTotals, LedgerTx, ReservationRow, SettleRow } from './quickml.ledger';

/** Reservations older than this are no longer treated as in flight (call timeout is 20 s). */
const IN_FLIGHT_SECONDS = 45;
const LOCK_NAME = 'quickml_usage_ledger';

const TOTALS_SQL = `
  SELECT
    COALESCE(SUM(l.cost_micro_inr), 0) AS month_micro,
    COALESCE(SUM(l.total_tokens) FILTER (WHERE l.usage_day = d.today), 0) AS day_tokens,
    COUNT(l.id) FILTER (WHERE l.usage_day = d.today) AS day_calls,
    COUNT(l.id) FILTER (WHERE l.usage_day = d.today AND l.user_id = $1) AS user_calls,
    COUNT(l.id) FILTER (WHERE l.usage_day = d.today AND l.org_id = $2) AS org_calls,
    COUNT(l.id) FILTER (
      WHERE l.status = 'RESERVED' AND l.created_at > now() - make_interval(secs => $3::double precision)
    ) AS in_flight
  FROM (SELECT (now() AT TIME ZONE 'UTC')::date AS today) d
  LEFT JOIN quickml_usage_ledger l ON l.usage_day >= date_trunc('month', d.today)::date`;

type Query = (text: string, params?: unknown[]) => Promise<{ rows: any[] }>;

const num = (value: unknown): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error('invalid ledger number');
  return parsed;
};

function txFor(q: Query): LedgerTx {
  return {
    async totals(userId: string, orgId: string): Promise<LedgerTotals> {
      const row = (await q(TOTALS_SQL, [userId, orgId, IN_FLIGHT_SECONDS])).rows[0];
      return {
        monthMicroInr: num(row.month_micro),
        dayTokens: num(row.day_tokens),
        dayCalls: num(row.day_calls),
        userDayCalls: num(row.user_calls),
        orgDayCalls: num(row.org_calls),
        inFlight: num(row.in_flight),
      };
    },
    async insertReserved(row: ReservationRow): Promise<string> {
      const res = await q(
        `INSERT INTO quickml_usage_ledger (user_id, org_id, cost_micro_inr, total_tokens)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [row.userId, row.orgId, row.reservedMicroInr, row.reservedTokens],
      );
      return String(res.rows[0].id);
    },
  };
}

export class PgLedgerStore implements LedgerStore {
  public async withLock<T>(fn: (tx: LedgerTx) => Promise<T>): Promise<T> {
    return db.transaction(async (q) => {
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', [LOCK_NAME]);
      return fn(txFor(q));
    });
  }

  public async settle(id: string, row: SettleRow): Promise<void> {
    await db.query(
      `UPDATE quickml_usage_ledger
          SET status = 'SETTLED', cost_micro_inr = $2, prompt_tokens = $3,
              completion_tokens = $4, total_tokens = $3::bigint + $4::bigint, settled_at = now()
        WHERE id = $1 AND status = 'RESERVED'`,
      [id, row.costMicroInr, row.promptTokens, row.completionTokens],
    );
  }

  public async markUnknown(id: string): Promise<void> {
    await db.query(
      `UPDATE quickml_usage_ledger SET status = 'UNKNOWN', settled_at = now()
        WHERE id = $1 AND status = 'RESERVED'`,
      [id],
    );
  }
}
