/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — GST Computation Engine (Pure Functions, Zero DB)
 *
 * Rule 12: this file is intentionally under 250 lines and holds NO database
 * access, so it can be unit-tested in CI without PostgreSQL.
 *
 * GST law enforced here:
 *  - Seller state == buyer place of supply  -> CGST + SGST (half rate each)
 *  - Seller state != buyer place of supply  -> IGST (full rate)
 *  - Cess is additive and applies to the taxable value
 *  - Grand total is rounded to the nearest rupee, and the difference is
 *    recorded as round_off so the ledger always balances to the paisa.
 */

export interface GstLineInput {
  description: string;
  qty?: number;
  unitPrice?: number;
  hsnCode?: string;
  gstRate?: number;
  cessRate?: number;
}

export interface GstLineResult {
  description: string;
  hsnCode: string | null;
  qty: number;
  unitPrice: number;
  gstRate: number;
  cessRate: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalAmount: number;
}

export interface InvoiceTotals {
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  taxAmount: number;
  roundOff: number;
  totalAmount: number;
  lines: GstLineResult[];
}

export interface GstContext {
  /** State code of the selling GSTIN, e.g. '23' for Madhya Pradesh. */
  sellerStateCode?: string | null;
  /** State code of the buyer's place of supply. Falls back to GSTIN prefix. */
  placeOfSupply?: string | null;
  /** Rate used when a line does not carry its own gstRate. */
  defaultGstRate?: number;
}

const DEFAULT_GST_RATE = 18;

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Extracts the two-digit state code from a GSTIN, or null when malformed. */
export function stateCodeFromGstin(gstin?: string | null): string | null {
  if (!gstin) return null;
  const clean = String(gstin).trim().toUpperCase();
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(clean) ? clean.slice(0, 2) : null;
}

export function isInterState(
  sellerStateCode?: string | null,
  placeOfSupply?: string | null
): boolean {
  if (!sellerStateCode || !placeOfSupply) return false;
  return sellerStateCode !== placeOfSupply;
}

/**
 * Computes one invoice line. `interState` decides whether the tax lands as
 * IGST or is split into CGST + SGST.
 */
export function computeLine(
  line: GstLineInput,
  interState: boolean,
  defaultGstRate: number = DEFAULT_GST_RATE
): GstLineResult {
  const qty = Number(line.qty ?? 1);
  const unitPrice = Number(line.unitPrice ?? 0);
  const gstRate = Number(line.gstRate ?? defaultGstRate);
  const cessRate = Number(line.cessRate ?? 0);

  const taxableAmount = round2((Number.isFinite(qty) ? qty : 1) * (Number.isFinite(unitPrice) ? unitPrice : 0));
  const taxAmount = round2((taxableAmount * gstRate) / 100);
  const cessAmount = round2((taxableAmount * cessRate) / 100);

  const cgstAmount = interState ? 0 : round2(taxAmount / 2);
  const sgstAmount = interState ? 0 : round2(taxAmount - cgstAmount);
  const igstAmount = interState ? taxAmount : 0;

  return {
    description: String(line.description ?? '').trim(),
    hsnCode: line.hsnCode ? String(line.hsnCode).trim() : null,
    qty: Number.isFinite(qty) ? qty : 1,
    unitPrice: Number.isFinite(unitPrice) ? unitPrice : 0,
    gstRate: Number.isFinite(gstRate) ? gstRate : defaultGstRate,
    cessRate: Number.isFinite(cessRate) ? cessRate : 0,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    cessAmount,
    totalAmount: round2(taxableAmount + cgstAmount + sgstAmount + igstAmount + cessAmount),
  };
}

/**
 * Computes every line plus the invoice header totals.
 * Never throws on empty input: an empty invoice is a valid zero invoice.
 */
export function computeInvoiceTotals(
  items: GstLineInput[] | undefined | null,
  context: GstContext = {}
): InvoiceTotals {
  const sellerState = context.sellerStateCode ?? null;
  const placeOfSupply = context.placeOfSupply ?? null;
  const interState = isInterState(sellerState, placeOfSupply);
  const defaultRate = Number(context.defaultGstRate ?? DEFAULT_GST_RATE);

  const lines = (items ?? []).map((item) => computeLine(item, interState, defaultRate));

  const taxableAmount = round2(lines.reduce((sum, line) => sum + line.taxableAmount, 0));
  const cgstAmount = round2(lines.reduce((sum, line) => sum + line.cgstAmount, 0));
  const sgstAmount = round2(lines.reduce((sum, line) => sum + line.sgstAmount, 0));
  const igstAmount = round2(lines.reduce((sum, line) => sum + line.igstAmount, 0));
  const cessAmount = round2(lines.reduce((sum, line) => sum + line.cessAmount, 0));
  const taxAmount = round2(cgstAmount + sgstAmount + igstAmount + cessAmount);

  const exactTotal = round2(taxableAmount + taxAmount);
  const totalAmount = Math.round(exactTotal);
  const roundOff = round2(totalAmount - exactTotal);

  return {
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    cessAmount,
    taxAmount,
    roundOff,
    totalAmount,
    lines,
  };
}

/** The financial year label used by the invoice series: '2026-27'. */
export function fiscalYearFor(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const startYear = month >= 4 ? year : year - 1;
  const endYear = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYear}`;
}
