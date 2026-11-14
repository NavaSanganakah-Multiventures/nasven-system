/**
 * The public site is a static export served from our own VPS; it has no
 * server of its own, so it talks to the core API directly.
 *
 * Set NEXT_PUBLIC_API_BASE at build time to point somewhere else (staging).
 * CORS on the API whitelists nasven.com and *.nasven.com.
 */
export const PUBLIC_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || 'https://api.nasven.com';

export const PUBLIC_API = {
  inquiry: `${PUBLIC_API_BASE}/api/v1/public/inquiry`,
  otpSend: `${PUBLIC_API_BASE}/api/v1/public/auth/otp/send`,
  otpVerify: `${PUBLIC_API_BASE}/api/v1/public/auth/otp/verify`,
};

/** The API answers `{ success, error: { code, message } }`; older code sent a bare string. */
export function apiErrorMessage(data: any, fallback: string): string {
  return data?.error?.message || (typeof data?.error === 'string' ? data.error : '') || fallback;
}
