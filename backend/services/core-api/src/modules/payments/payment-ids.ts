/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Gateway id validation.
 *
 * Razorpay ids (`order_…`, `pay_…`, `sub_…`) are opaque tokens that end up
 * inside REST URL paths. Anything else — a slash, a query string, a space —
 * must never reach the gateway, otherwise a caller-controlled value can
 * rewrite the request path. Every id is validated at the client boundary, so
 * no caller can forget the check.
 */

export type RazorpayIdKind = 'order' | 'payment' | 'subscription';

const PATTERNS: Record<RazorpayIdKind, RegExp> = {
  order: /^order_[A-Za-z0-9]{6,}$/,
  payment: /^pay_[A-Za-z0-9]{6,}$/,
  subscription: /^sub_[A-Za-z0-9]{6,}$/,
};

export function isValidRazorpayId(kind: RazorpayIdKind, value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return PATTERNS[kind].test(value.trim());
}

/** Returns the trimmed id or throws — the caller never sees a raw id again. */
export function requireRazorpayId(kind: RazorpayIdKind, value: unknown): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!isValidRazorpayId(kind, trimmed)) {
    throw new Error(`Invalid Razorpay ${kind} id format`);
  }
  return trimmed;
}
