/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Supported two-factor methods for the current authentication flow.
 *
 * TOTP is intentionally rejected until secret enrollment and code verification
 * are implemented end-to-end: storing "TOTP" in the users table while the
 * server actually mails an email OTP is a false promise to the user.
 */

export type TwoFactorMethod = 'EMAIL_OTP';

export const SUPPORTED_TWO_FACTOR_METHOD: TwoFactorMethod = 'EMAIL_OTP';

/**
 * Normalises whatever is stored in `users.two_factor_method`.
 * Throws for a method the server cannot actually perform, so the caller can
 * reject the request instead of silently sending a different second factor.
 */
export function resolveTwoFactorMethod(method?: string | null): TwoFactorMethod {
  const normalized = String(method ?? '').trim().toUpperCase();
  if (normalized === '' || normalized === SUPPORTED_TWO_FACTOR_METHOD) {
    return SUPPORTED_TWO_FACTOR_METHOD;
  }
  if (normalized === 'TOTP') {
    throw new Error('TOTP verification is not available yet. Select EMAIL_OTP.');
  }
  throw new Error(`Unsupported two-factor method: ${normalized}`);
}

/**
 * What a login challenge may report for a stored method.
 *
 * Unlike resolveTwoFactorMethod this never throws: a stale row (e.g. 'TOTP'
 * left over from before the flow was removed) must not lock the user out of
 * their own login. We report the method we really perform — the email OTP —
 * and the account keeps working.
 */
export function reportedTwoFactorMethod(method?: string | null): TwoFactorMethod {
  const normalized = String(method ?? '').trim().toUpperCase();
  if (normalized === SUPPORTED_TWO_FACTOR_METHOD) {
    return SUPPORTED_TWO_FACTOR_METHOD;
  }
  // Stale or unknown value: the challenge is an email OTP, so say so.
  return SUPPORTED_TWO_FACTOR_METHOD;
}
