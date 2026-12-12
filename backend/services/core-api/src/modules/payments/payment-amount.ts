/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Payment amount / currency guard.
 *
 * The checkout signature proves that a payment id belongs to an order — it
 * says nothing about how much was actually paid. Without this comparison a
 * partially paid (or zero-value) payment would mark the whole order as PAID
 * and unlock the product.
 */

export interface PaidAmount {
  /** Amount the gateway reported, in the smallest currency unit. Null = the
   * gateway did not report one — treated as a failure by paymentCoversOrder,
   * never as a pass. */
  paidAmount: number | null;
  paidCurrency: string | null;
}

export interface AmountCheck {
  ok: boolean;
  reason?: string;
}

export function paymentCoversOrder(
  paid: PaidAmount,
  orderAmountPaise: number,
  orderCurrency: string
): AmountCheck {
  if (paid.paidAmount === null) {
    // Fail closed. Every caller of this guard has already confirmed the
    // payment is captured, so a missing amount means the gateway response is
    // malformed — accepting it would mark the order PAID for free.
    return { ok: false, reason: 'Payment amount was not reported by the gateway' };
  }

  const due = Number(orderAmountPaise);
  if (!Number.isFinite(due) || due < 0) {
    return { ok: false, reason: `Order amount ${orderAmountPaise} is not a valid amount` };
  }

  // NaN is a number but compares false against everything — without this
  // check a NaN amount would slip past the comparison below.
  if (!Number.isFinite(paid.paidAmount)) {
    return { ok: false, reason: `Payment amount ${paid.paidAmount} is not a valid amount` };
  }

  if (paid.paidAmount < due) {
    return {
      ok: false,
      reason: `Payment amount ${paid.paidAmount} is less than the order amount ${due}`,
    };
  }

  if (paid.paidCurrency && String(paid.paidCurrency) !== String(orderCurrency)) {
    return {
      ok: false,
      reason: `Payment currency ${paid.paidCurrency} does not match the order currency`,
    };
  }

  return { ok: true };
}
