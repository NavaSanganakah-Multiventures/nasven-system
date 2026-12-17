/**
 * Form rules shared by register and reset.
 *
 * These are the same rules the API enforces (password >= 8 characters), kept
 * here so a user learns about a typo before a round trip, not after. The API
 * remains the authority — this file never replaces its check, it only saves a
 * pointless request.
 */

export type FieldErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | undefined {
  const email = value.trim();
  if (!email) return 'ईमेल ज़रूरी है।';
  if (!EMAIL.test(email)) return 'ईमेल का रूप सही नहीं है।';
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (!value) return 'पासवर्ड ज़रूरी है।';
  if (value.length < 8) return 'पासवर्ड कम से कम 8 अक्षर का होना चाहिए।';
  return undefined;
}

export function validateFullName(value: string): string | undefined {
  const name = value.trim();
  if (!name) return 'पूरा नाम ज़रूरी है।';
  if (name.length < 2) return 'नाम बहुत छोटा है।';
  return undefined;
}

export function validateOtp(value: string): string | undefined {
  const otp = value.trim();
  if (!otp) return 'कोड ज़रूरी है।';
  if (!/^\d{4,8}$/.test(otp)) return 'कोड अंकों में होना चाहिए।';
  return undefined;
}

/** Drops the undefined entries so a caller can test `Object.keys(...).length`. */
export function compact(errors: Record<string, string | undefined>): FieldErrors {
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => Boolean(message)),
  ) as FieldErrors;
}
