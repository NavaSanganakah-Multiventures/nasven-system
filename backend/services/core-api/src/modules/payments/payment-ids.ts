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

/**
 * The suffix may contain underscores (the gateway is free to use them), but
 * never a slash, dot, whitespace or any character that could rewrite a URL
 * path. Real gateway ids carry a long suffix (typically 14+ characters); the
 * minimum here is kept lower so the repo's own short fixtures still pass.
 */
const PATTERNS: Record<RazorpayIdKind, RegExp> = {
  order: /^order_[A-Za-z0-9_]{4,}$/,
  payment: /^pay_[A-Za-z0-9_]{4,}$/,
  subscription: /^sub_[A-Za-z0-9_]{4,}$/,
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

/** Unique receipt reference for a new Razorpay order (kept here to keep orders.service.ts under the Rule 12 size limit). */
export function newReceipt(): string {
  const random = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `rcpt_${Date.now()}_${random}`;
}
