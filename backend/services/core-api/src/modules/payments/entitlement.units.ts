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
 * Each claim is one UPDATE over a FOR UPDATE SKIP LOCKED subselect, so two
 * parallel requests can never take the same unit, and the CHECK constraint
 * (used <= total) is the last line of defence. Must run on the transaction
 * handle of createReportJob(), never on the pool.
 */
export async function consumeReportUnit(
  q: Query,
  userId: string,
  productCode: string = DEEP_REPORT_PRODUCT_CODE
): Promise<ReportUnitClaim | null> {
  const ages: Array<{ t: (typeof TABLES)[number]; at: number }> = [];
  for (const t of TABLES) {
    const peek = await q(
      `SELECT created_at FROM ${t.table} WHERE ${ELIGIBLE(t.extra)} ORDER BY created_at ASC, id ASC LIMIT 1`,
      [userId, productCode]
    );
    if (peek.rows[0]) ages.push({ t, at: new Date(peek.rows[0].created_at).getTime() });
  }
  ages.sort((a, b) => a.at - b.at);
  for (const { t } of ages) {
    const claimed = await q(
      `UPDATE ${t.table}
          SET entitlement_units_used = entitlement_units_used + 1, updated_at = CURRENT_TIMESTAMP
        WHERE id = (SELECT id FROM ${t.table} WHERE ${ELIGIBLE(t.extra)}
                     ORDER BY created_at ASC, id ASC LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING id`,
      [userId, productCode]
    );
    if (claimed.rows[0]) return { source: t.source, orderId: String(claimed.rows[0].id) };
  }
  return null;
}
