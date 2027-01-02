/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Report units: one PAID payment (Razorpay order or Zoho session) entitles the
 * buyer to a fixed number of Deep Report PDFs.
 *
 * The count comes from payment_products.notes.report_units (default 2) and is
 * stored on the payment row when it is created. createReportJob() calls
 * consumeReportUnit() inside its transaction, after the per-organization quota
 * lock, so the claim and the system_jobs INSERT commit or roll back together.
 * A unit is only ever taken from the caller's own, PAID, not refunded payment
 * for the deep-report product.
 */
import type { DbQueryResult } from '../../core/adapters/db';
import { DEEP_REPORT_PRODUCT_CODE } from './entitlement.service';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

export const DEFAULT_REPORT_UNITS = 2;
const MAX_REPORT_UNITS = 20;

export type EntitlementSource = 'razorpay' | 'zoho';
export interface ReportUnitClaim {
  source: EntitlementSource;
  orderId: string;
}

/** Units per payment from a product's `notes` JSON. Invalid or missing => default. */
export function reportUnitsFromNotes(notes: unknown): number {
  const raw = notes && typeof notes === 'object' ? (notes as Record<string, unknown>).report_units : undefined;
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_REPORT_UNITS ? n : DEFAULT_REPORT_UNITS;
}

const TABLES: Array<{ source: EntitlementSource; table: string; extra: string }> = [
  { source: 'razorpay', table: 'razorpay_orders', extra: '' },
  { source: 'zoho', table: 'zoho_payment_sessions', extra: "AND product_kind = 'astrology_report'" },
];

const ELIGIBLE = (extra: string) =>
  `user_id = $1 AND product_ref = $2 AND status = 'PAID' ${extra}
   AND refunded_at IS NULL AND entitlement_units_used < entitlement_units_total`;

/**
 * Takes one unit from the user's oldest eligible payment, or returns null.
 * Must run on the transaction handle of createReportJob(), never on the pool.
 *
 * Locking: both tables are locked with a blocking SELECT ... FOR UPDATE, always
 * razorpay_orders first, then zoho_payment_sessions, each ordered by
 * (created_at, id). A fixed order means two consumers can never wait on each
 * other in a cycle, and a blocking lock (not SKIP LOCKED) makes concurrent
 * requests on the same payment queue up: the second request takes the second
 * unit and only the third gets the true 402. After the wait PostgreSQL
 * re-checks the WHERE clause, so a row that just ran out of units is skipped.
 * The CHECK constraint (used <= total) stays the last line of defence.
 */
export async function consumeReportUnit(
  q: Query,
  userId: string,
  productCode: string = DEEP_REPORT_PRODUCT_CODE
): Promise<ReportUnitClaim | null> {
  const locked: Array<{ t: (typeof TABLES)[number]; id: string; at: number }> = [];
  for (const t of TABLES) {
    const rows = await q(
      `SELECT id, created_at FROM ${t.table} WHERE ${ELIGIBLE(t.extra)} ORDER BY created_at ASC, id ASC FOR UPDATE`,
      [userId, productCode]
    );
    for (const r of rows.rows) locked.push({ t, id: String(r.id), at: new Date(r.created_at).getTime() });
  }
  // Array.sort is stable, so equal timestamps keep the fixed table order.
  locked.sort((a, b) => a.at - b.at);
  for (const { t, id } of locked) {
    const claimed = await q(
      `UPDATE ${t.table}
          SET entitlement_units_used = entitlement_units_used + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND refunded_at IS NULL AND entitlement_units_used < entitlement_units_total
       RETURNING id`,
      [id]
    );
    if (claimed.rows[0]) return { source: t.source, orderId: String(claimed.rows[0].id) };
  }
  return null;
}
