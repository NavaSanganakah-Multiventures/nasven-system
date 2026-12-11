/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Which plan catalogue belongs to which Razorpay account.
 *
 * The two accounts sell different things: the astrology account serves the
 * `astrology_plan` catalogue, the platform account everything else. Without
 * this split, a platform sync pushes the astrology plans to the platform
 * dashboard (and pulls the platform catalogue into the astrology pricing
 * page).
 */

import type { RazorpayAccount } from './razorpay.client';

export const ASTROLOGY_PRODUCT_KIND = 'astrology_plan';
export const PLATFORM_PRODUCT_KIND = 'platform_plan';

/** The product_kind a catalogue belongs to. */
export function productKindForAccount(account: RazorpayAccount): string {
  return account === 'astrology' ? ASTROLOGY_PRODUCT_KIND : PLATFORM_PRODUCT_KIND;
}

/**
 * The catalogue an account owns, as a SQL fragment plus its parameters.
 * The astrology account owns exactly the astrology catalogue; the platform
 * account owns everything that is not astrology.
 */
export function productKindFilter(account: RazorpayAccount): { sql: string; params: string[] } {
  return account === 'astrology'
    ? { sql: 'product_kind = $1', params: [ASTROLOGY_PRODUCT_KIND] }
    : { sql: 'product_kind <> $1', params: [ASTROLOGY_PRODUCT_KIND] };
}
