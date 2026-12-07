// Astrology NASA — Auth service (register / login / me / logout)
// Single universal auth gateway with cross-app SSO sync

import {
  CORE_API_BASE_URL,
  astroCall,
  fetchWithTimeout,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setRefreshToken,
  setApiKey,
  setStoredUser,
  clearAuthState,
} from './api-client';
import type { AuthUser, LoginResult, MeResult, ApiEnvelope } from './types';

export interface RegisterResult {
  message: string;
  email: string;
  requiresEmailVerification: boolean;
  /** Present only outside production; lets CI and local dev automate the step. */
  devOtp?: string;
}

/**
 * Read a JSON body without ever letting a non-JSON response reach the screen.
 *
 * On the Workers runtime a request to a bare IP (127.0.0.1) is refused by
 * Cloudflare with the plain-text body `error code: 1003`. `res.json()` then
 * throws `Unexpected token 'e', "error code: 1003 " is not valid JSON`, and that
 * raw message used to be shown to the user. An unreachable API is not a parse
 * error; it is a reachability error and must be named as one.
 */
type JsonRead = { json: Record<string, any> | null; reason: string | null };

async function readJson(res: Response): Promise<JsonRead> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) {
    return {
      json: null,
      reason: `API से JSON नहीं मिला (HTTP ${res.status}) — सर्वर तक पहुँच नहीं बनी।`,
    };
  }
  const json = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (!json) {
    return {
      json: null,
      reason: `API का जवाब पढ़ा नहीं जा सका (HTTP ${res.status})।`,
    };
  }
  return { json, reason: null };
}

export async function registerAccount(
  name: string,
  email: string,
  password: string
): Promise<ApiEnvelope<RegisterResult>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: name, email, password }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
    if (json.success && json.data) {
      // Registration no longer signs anyone in: no session/tokens and no API
      // key until the emailed code is confirmed. The register page shows the
      // verification step; the key appears in the dashboard after login.
      return {
        success: true,
        data: {
          message: 'Verification code sent',
          email: json.data.user?.email || email,
          requiresEmailVerification: json.data.requiresEmailVerification === true,
          devOtp: json.data.devOtp,
        },
      };
    }
    return {
      success: false,
      error: {
        code: json.error?.code || 'REGISTRATION_FAILED',
        message: registerErrorMessage(json),
      },
    };
  } catch (err) {
    // The detail stays in the console; the user gets a sentence, never a parser message.
    console.error('[astrology] registration request failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

function verificationErrorMessage(json: Record<string, any>): string {
  const code = json.error?.code as string | undefined;
  if (code === 'TOO_MANY_ATTEMPTS') {
    return 'बहुत ज़्यादा गलत कोड दर्ज हुए। कृपया नया कोड माँगें।';
  }
  if (code === 'RESEND_COOLDOWN') {
    return 'नया कोड माँगने से पहले एक मिनट रुकिए।';
  }
  if (code === 'ALREADY_VERIFIED') {
    return 'यह ईमेल पहले ही सत्यापित है। अब लॉगिन कीजिए।';
  }
  if (code === 'INVALID_OTP') {
    return 'कोड गलत या समय-समाप्त है।';
  }
  return 'सत्यापन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।';
}

/** Confirms the emailed code; a session still requires a normal login. */
export async function verifyEmail(
  email: string,
  otp: string
): Promise<ApiEnvelope<{ verified: boolean }>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return { success: false, error: { code: 'API_UNREACHABLE', message: reason || 'API तक पहुँच नहीं बनी।' } };
    }
    if (json.success) {
      return { success: true, data: { verified: json.data?.verified === true } };
    }
    return {
      success: false,
      error: { code: json.error?.code || 'VERIFICATION_FAILED', message: verificationErrorMessage(json) },
    };
  } catch (err) {
    console.error('[astrology] email verification request failed', err);
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी।' },
    };
  }
}

/** Requests another verification code (server enforces the 60s cooldown). */
export async function resendVerification(
  email: string
): Promise<ApiEnvelope<{ sent: boolean; devOtp?: string }>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/verify-email/resend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return { success: false, error: { code: 'API_UNREACHABLE', message: reason || 'API तक पहुँच नहीं बनी।' } };
    }
    if (json.success) {
      return { success: true, data: { sent: json.data?.sent === true, devOtp: json.data?.devOtp } };
    }
    return {
      success: false,
      error: { code: json.error?.code || 'RESEND_FAILED', message: verificationErrorMessage(json) },
    };
  } catch (err) {
    console.error('[astrology] verification resend failed', err);
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी।' },
    };
  }
}

/** Central login payload: a session, or a 2FA challenge, or neither. */
interface CentralLoginData {
  user?: { id?: string; email?: string; fullName?: string; name?: string };
  tokens?: { accessToken?: string; refreshToken?: string };
  requiresTwoFactor?: boolean;
  twoFactorToken?: string;
}

/**
 * Stores the issued tokens and hydrates the astrology extension profile.
 *
 * A missing `/profile` answer must never turn a real login into a crash: the
 * form used to read `json.data.user.id` unconditionally, so a 2FA challenge (a
 * 200 without `user`) threw a TypeError and the screen said "network error".
 */
async function hydrateSession(data: CentralLoginData): Promise<ApiEnvelope<LoginResult>> {
  const token = data.tokens?.accessToken;
  if (token) setAccessToken(token);
  const refresh = data.tokens?.refreshToken;
  if (refresh) setRefreshToken(refresh);

  // Store the identity the gateway just returned and finish here. The old
  // version awaited a second `/astrology/profile` round-trip before reporting
  // success, so the login button sat lifeless for seconds on a slow network
  // and a stalled profile call could hold the whole flow. The destination page
  // hydrates the richer profile (plan, API key, usage) through AuthProvider,
  // which already owns the "checking" state.
  const centralUser = data.user;
  const user: AuthUser = {
    id: centralUser?.id || '',
    name: centralUser?.fullName || centralUser?.name || centralUser?.email || 'NASVEN user',
    email: centralUser?.email || '',
    plan: 'free',
    api_key: null,
  };
  setStoredUser<AuthUser>(user);
  return { success: true, data: { token: token || '', user } };
}

/**
 * The central gateway answers registration failures with English sentences.
 * They must never reach a Hindi screen verbatim: a duplicate email, a weak
 * password and an internal error all look the same to the person otherwise.
 */
function registerErrorMessage(json: Record<string, any>): string {
  const code = json.error?.code as string | undefined;
  const raw = (json.error?.message as string) || '';
  if (code === 'WEAK_PASSWORD' || /at least 8/i.test(raw)) {
    return 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।';
  }
  if (code === 'INVALID_EMAIL' || /valid email/i.test(raw)) {
    return 'कृपया मान्य ईमेल पता दर्ज करें।';
  }
  if (code === 'INVALID_INPUT') {
    return 'कृपया नाम, ईमेल और पासवर्ड सही ढंग से भरें।';
  }
  if (/already exists/i.test(raw)) {
    return 'इस ईमेल से खाता पहले से मौजूद है। कृपया लॉगिन करें।';
  }
  return 'पंजीकरण पूरा नहीं हो सका। कृपया पुनः प्रयास करें।';
}

function authErrorMessage(json: Record<string, any>): string {
  const code = json.error?.code as string | undefined;
  const raw = (json.error?.message as string) || '';
  // A temporary lockout is not a wrong password and must say so.
  if (code === 'ACCOUNT_LOCKED' || /अत्यधिक असफल/.test(raw)) return raw;
  if (code === 'EMAIL_NOT_VERIFIED') {
    return 'पहले ईमेल सत्यापित करें — आपके इनबॉक्स में भेजा गया 6 अंकों का कोड दर्ज कीजिए।';
  }
  if (code === 'AUTH_FAILED' || /invalid email or password/i.test(raw)) {
    return 'ईमेल या पासवर्ड सही नहीं है।';
  }
  return 'लॉगिन विफल रहा। कृपया पुनः प्रयास करें।';
}

export async function loginAccount(
  email: string,
  password: string
): Promise<ApiEnvelope<LoginResult>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
    if (json.success && json.data) {
      // 2FA is a 200 with a challenge, not a session. The caller must ask for
      // the OTP; treating this as success signs nobody in.
      if (json.data.requiresTwoFactor) {
        return {
          success: true,
          data: {
            requiresTwoFactor: true,
            twoFactorToken: json.data.twoFactorToken,
          },
        };
      }
      if (!json.data.tokens?.accessToken) {
        return {
          success: false,
          error: {
            code: 'AUTH_FAILED',
            message: 'लॉगिन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।',
          },
        };
      }
      return hydrateSession(json.data);
    }
    return {
      success: false,
      error: {
        code: json.error?.code || 'AUTH_FAILED',
        message: authErrorMessage(json),
      },
    };
  } catch (err) {
    // The detail stays in the console; the user gets a sentence, never a parser message.
    console.error('[astrology] login request failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

/**
 * Second step of a 2FA login. The challenge token only proves the password was
 * correct; the session exists only after this call returns tokens.
 */
export async function verifyTwoFactorLogin(
  twoFactorToken: string,
  code: string
): Promise<ApiEnvelope<LoginResult>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/2fa/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ twoFactorToken, code }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
    if (json.success && json.data?.tokens?.accessToken) {
      return hydrateSession(json.data);
    }
    return {
      success: false,
      error: {
        code: json.error?.code || '2FA_FAILED',
        message:
          json.error?.code === '2FA_FAILED'
            ? 'कोड सही नहीं है या समय समाप्त हो गया। कृपया नया कोड भेजें।'
            : json.error?.message || 'सत्यापन विफल रहा।',
      },
    };
  } catch (err) {
    console.error('[astrology] 2FA verify failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — सत्यापन पूरा नहीं हो सका। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

/** Resends the 2FA email OTP for an active challenge token. */
export async function resendTwoFactorLogin(
  twoFactorToken: string
): Promise<ApiEnvelope<{ message?: string }>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/2fa/resend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ twoFactorToken }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: { code: 'API_UNREACHABLE', message: reason || 'API तक पहुँच नहीं बनी।' },
      };
    }
    if (json.success) {
      return { success: true, data: json.data || {} };
    }
    return {
      success: false,
      error: {
        code: json.error?.code || '2FA_RESEND_FAILED',
        message: json.error?.message || 'नया कोड नहीं भेजा जा सका।',
      },
    };
  } catch (err) {
    console.error('[astrology] 2FA resend failed', err);
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'नेटवर्क त्रुटि — कोड नहीं भेजा जा सका।' },
    };
  }
}

/**
 * Session identity comes from the central `/api/v1/auth/*` gateway; this call
 * only reads the astrology extension profile (plan, API key, usage). It is
 * deliberately not an `/auth/*` route, so the module cannot grow a second
 * authentication system (Rule 02 §5.3).
 */
export async function fetchMe(): Promise<ApiEnvelope<MeResult>> {
  return astroCall<MeResult>('/profile', {}, 'bearer');
}

/**
 * Rotates the caller's astrology API key. Keys exist only as digests now
 * (migration 0064), so this response is the one moment the new plaintext is
 * visible — the dashboard shows it once and stores it locally for this
 * browser; the old key stops working immediately.
 */
export async function regenerateApiKey(): Promise<
  ApiEnvelope<{ apiKey: string; apiKeyLast4: string; apiKeyStatus: string; plan: string }>
> {
  return astroCall('/profile/api-key/regenerate', { method: 'POST' }, 'bearer');
}

/**
 * Signs out for real. Local state is cleared **first** so the UI can never
 * look signed in while the revoke request is in flight — waiting for the
 * network is what left a logged-out person sitting on /dashboard with a
 * "session could not be verified" card. The credentials are captured before
 * clearing so the server can still revoke the session (body + header), and
 * the revoke itself is allowed to fail: this device is already signed out.
 */
export async function logout(): Promise<void> {
  const token = getAccessToken();
  const refreshToken = getRefreshToken();
  clearAuthState();
  try {
    await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(refreshToken ? { refreshToken } : {}),
      credentials: 'include',
      // The caller navigates away immediately after logout; keepalive lets the
      // revoke reach the gateway instead of being cancelled by the unload.
      keepalive: true,
    });
  } catch {
    // Offline logout still clears this device; the session will expire server-side.
  }
}

export function saveApiKeyLocally(apiKey: string): void {
  setApiKey(apiKey);
}

/** Step 1 of password recovery: ask the gateway to email a 6-digit code. */
export async function requestPasswordReset(
  email: string
): Promise<ApiEnvelope<{ message?: string }>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
    if (json.success) return { success: true, data: json.data || {} };
    return {
      success: false,
      error: {
        code: json.error?.code || 'FORGOT_FAILED',
        message: 'रीसेट कोड नहीं भेजा जा सका। कृपया पुनः प्रयास करें।',
      },
    };
  } catch (err) {
    console.error('[astrology] password reset request failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — कोड नहीं भेजा जा सका। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

/** Step 2 of password recovery: verify the emailed code and set a new password. */
export async function resetPassword(
  email: string,
  otp: string,
  newPassword: string
): Promise<ApiEnvelope<{ message?: string }>> {
  try {
    const res = await fetchWithTimeout(`${CORE_API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword }),
    });
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
    if (json.success) return { success: true, data: json.data || {} };
    const raw = (json.error?.message as string) || '';
    return {
      success: false,
      error: {
        code: json.error?.code || 'RESET_FAILED',
        message:
          /at least 8/i.test(raw)
            ? 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।'
            : /invalid or expired/i.test(raw)
              ? 'कोड सही नहीं है या समय समाप्त हो गया। कृपया नया कोड भेजें।'
              : 'पासवर्ड रीसेट नहीं हो सका। कृपया पुनः प्रयास करें।',
      },
    };
  } catch (err) {
    console.error('[astrology] password reset failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — पासवर्ड रीसेट नहीं हो सका। कृपया पुनः प्रयास करें।',
      },
    };
  }
}
