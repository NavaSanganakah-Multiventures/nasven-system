/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Strict input validation for the superadmin product price editor.
 *
 * Only `amount_paise`, `status`, `report_units` may change, and only with the
 * exact types below. Unknown fields are rejected (not ignored) so a typo such as
 * `amount` can never look like a successful save. `product_code`, `currency`
 * and `product_kind` are immutable through this API.
 */

/** Price floor in paise: Rs 1 (same CHECK as payment_products.amount_paise). */
export const MIN_PRODUCT_PAISE = 100;
/** Sanity ceiling: Rs 1,00,00,000 (10 crore paise). Catches a misplaced decimal. */
export const MAX_PRODUCT_PAISE = 1_000_000_000;
export const MIN_REPORT_UNITS = 1;
export const MAX_REPORT_UNITS = 20;
export const REPORT_PRODUCT_KIND = 'astrology_report';
export const PRODUCT_STATUSES = ['ACTIVE', 'ARCHIVED'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export interface ProductPatch {
  amount_paise?: number;
  status?: ProductStatus;
  report_units?: number;
  expected_updated_at?: string;
}

export type PatchParse = { ok: true; patch: ProductPatch } | { ok: false; message: string };

const ALLOWED = new Set(['amount_paise', 'status', 'report_units', 'expected_updated_at']);
/**
 * UTC ISO timestamp with exactly six fractional digits, the same shape as the
 * service's to_char(..., 'US') value. The service compares strings, so any
 * shorter form (e.g. trimmed zeros) would always be a spurious 409.
 */
const UPDATED_AT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;
export const PRODUCT_CODE_RE = /^[A-Za-z0-9_-]{1,80}$/;

const bad = (message: string): PatchParse => ({ ok: false, message });

/** Parses an untrusted PATCH body. Never throws. */
export function parseProductPatch(body: unknown): PatchParse {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Request body must be a JSON object');
  const input = body as Record<string, unknown>;
  const unknown = Object.keys(input).filter((k) => !ALLOWED.has(k));
  if (unknown.length > 0) return bad(`Unknown field(s): ${unknown.slice(0, 5).join(', ').slice(0, 80)}`);

  const patch: ProductPatch = {};
  if ('amount_paise' in input) {
    const v = input.amount_paise;
    if (typeof v !== 'number' || !Number.isSafeInteger(v)) return bad('amount_paise must be an integer number of paise');
    if (v < MIN_PRODUCT_PAISE) return bad('amount_paise must be at least 100 (Rs 1)');
    if (v > MAX_PRODUCT_PAISE) return bad(`amount_paise must be at most ${MAX_PRODUCT_PAISE}`);
    patch.amount_paise = v;
  }
  if ('status' in input) {
    const v = input.status;
    if (typeof v !== 'string' || !(PRODUCT_STATUSES as readonly string[]).includes(v)) {
      return bad('status must be ACTIVE or ARCHIVED');
    }
    patch.status = v as ProductStatus;
  }
  if ('report_units' in input) {
    const v = input.report_units;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < MIN_REPORT_UNITS || v > MAX_REPORT_UNITS) {
      return bad(`report_units must be an integer from ${MIN_REPORT_UNITS} to ${MAX_REPORT_UNITS}`);
    }
    patch.report_units = v;
  }
  if ('expected_updated_at' in input) {
    const v = input.expected_updated_at;
    if (typeof v !== 'string' || !UPDATED_AT_RE.test(v)) return bad('expected_updated_at must be the updated_at value from the list');
    patch.expected_updated_at = v;
  }
  if (patch.amount_paise === undefined && patch.status === undefined && patch.report_units === undefined) {
    return bad('Provide at least one of amount_paise, status, report_units');
  }
  return { ok: true, patch };
}
