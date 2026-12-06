/**
 * Supported two-factor methods for the current authentication flow.
 * TOTP is intentionally rejected until secret enrollment and code verification
 * are implemented end-to-end; storing "TOTP" while issuing email OTP is unsafe.
 */
export type TwoFactorMethod = 'EMAIL_OTP';

export function resolveTwoFactorMethod(method?: string | null): TwoFactorMethod {
  const normalized = (method || 'EMAIL_OTP').trim().toUpperCase();
  if (normalized !== 'EMAIL_OTP') {
    throw new Error('TOTP verification is not available yet. Select EMAIL_OTP.');
  }
  return 'EMAIL_OTP';
}
