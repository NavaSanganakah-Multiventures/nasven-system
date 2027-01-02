/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin product catalogue: list and price/status/report-units edits.
 *
 * A price change only affects orders created afterwards: checkout copies
 * `amount_paise` (and the report units) onto the order row when it is created
 * and verification compares the payment with that copy, never with this table.
 * Each edit runs in one transaction: row lock, optimistic-concurrency check,
 * UPDATE and the audit row commit together, so an edit with no audit trail
 * cannot exist.
 */
import { db } from '../../core/db/pool';
import { DEFAULT_REPORT_UNITS, reportUnitsFromNotes } from './entitlement.units';
import { REPORT_PRODUCT_KIND, type ProductPatch, type ProductStatus } from './admin-products.validation';

export interface AdminProduct {
  product_code: string;
  name: string;
  product_kind: string;
  amount_paise: number;
  currency: string;
  status: ProductStatus;
  /** Deep Report PDFs one payment buys; null for products that are not reports. */
  report_units: number | null;
  /** UTC ISO with microseconds. Send it back as `expected_updated_at`. */
  updated_at: string;
}

export const AUDIT_EVENT_PRODUCT_UPDATED = 'PAYMENT_PRODUCT_UPDATED';

const UPDATED_AT_SQL = `to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at`;
const COLUMNS = `product_code, name, product_kind, amount_paise, currency, status, notes, ${UPDATED_AT_SQL}`;

function toProduct(row: Record<string, unknown>): AdminProduct {
  const isReport = row.product_kind === REPORT_PRODUCT_KIND;
  return {
    product_code: String(row.product_code),
    name: String(row.name),
    product_kind: String(row.product_kind),
    amount_paise: Number(row.amount_paise),
    currency: String(row.currency),
    status: row.status as ProductStatus,
    report_units: isReport ? reportUnitsFromNotes(row.notes) : null,
    updated_at: String(row.updated_at),
  };
}

export async function listAdminProducts(): Promise<AdminProduct[]> {
  const res = await db.query(
    `SELECT ${COLUMNS} FROM payment_products ORDER BY status ASC, product_kind ASC, product_code ASC`
  );
  return res.rows.map(toProduct);
}

export interface UpdateActor {
  userId: string;
  email: string;
  requestId: string;
  ipAddress?: string;
  userAgent?: string;
}

export type UpdateOutcome =
  | { ok: true; product: AdminProduct; changed: boolean }
  | { ok: false; code: 'NOT_FOUND' | 'CONFLICT' | 'UNITS_NOT_APPLICABLE' };

export async function updateAdminProduct(
  productCode: string,
  patch: ProductPatch,
  actor: UpdateActor
): Promise<UpdateOutcome> {
  return db.transaction(async (q): Promise<UpdateOutcome> => {
    const found = await q(`SELECT ${COLUMNS} FROM payment_products WHERE product_code = $1 FOR UPDATE`, [productCode]);
    const row = found.rows[0];
    if (!row) return { ok: false, code: 'NOT_FOUND' };
    const before = toProduct(row);

    if (patch.expected_updated_at !== undefined && patch.expected_updated_at !== before.updated_at) {
      return { ok: false, code: 'CONFLICT' };
    }
    if (patch.report_units !== undefined && before.report_units === null) {
      return { ok: false, code: 'UNITS_NOT_APPLICABLE' };
    }

    const after = {
      amount_paise: patch.amount_paise ?? before.amount_paise,
      status: patch.status ?? before.status,
      report_units: patch.report_units ?? before.report_units,
    };
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of ['amount_paise', 'status', 'report_units'] as const) {
      if (before[key] !== after[key]) changes[key] = { from: before[key], to: after[key] };
    }
    if (Object.keys(changes).length === 0) return { ok: true, product: before, changed: false };

    const oldNotes = row.notes && typeof row.notes === 'object' && !Array.isArray(row.notes) ? row.notes : {};
    const notes = after.report_units === null ? oldNotes : { ...oldNotes, report_units: after.report_units ?? DEFAULT_REPORT_UNITS };
    const updated = await q(
      `UPDATE payment_products
          SET amount_paise = $2, status = $3, notes = $4::jsonb, updated_at = CURRENT_TIMESTAMP
        WHERE product_code = $1
      RETURNING ${COLUMNS}`,
      [productCode, after.amount_paise, after.status, JSON.stringify(notes)]
    );

    await q(
      `INSERT INTO security_audit_logs
         (org_id, user_id, email, event_type, severity, ip_address, user_agent, device_summary, metadata)
       VALUES (NULL, $1, $2, $3, 'WARNING', $4, $5, NULL, $6::jsonb)`,
      [
        actor.userId,
        actor.email.toLowerCase().trim(),
        AUDIT_EVENT_PRODUCT_UPDATED,
        actor.ipAddress || null,
        actor.userAgent ? actor.userAgent.slice(0, 512) : null,
        JSON.stringify({ product_code: productCode, request_id: actor.requestId, changes }),
      ]
    );
    return { ok: true, product: toProduct(updated.rows[0]), changed: true };
  });
}
