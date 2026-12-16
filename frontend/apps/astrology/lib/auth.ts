// Astrology NASA — session identity (central gateway) + extension profile.
//
// Auth *forms* (login, register + email verification, 2FA, password reset)
// live on the account app (account.nasven.com) and hand the SSO session back
// through the .nasven.com cookies. This module only consumes that session:
// the astrology extension profile (plan, API key, usage), API-key rotation,
// and a logout that revokes server-side while clearing local state first.

import {
  CORE_API_BASE_URL,
  astroCall,
  fetchWithTimeout,
  getAccessToken,
  getLegacyRefreshToken,
  setApiKey,
  clearAuthState,
  clearAuthStateSilent,
} from './api-client';
import type { MeResult, ApiEnvelope } from './types';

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
 * Step-up proof for sensitive actions (API-key regenerate): re-authenticates
 * the current central session with the account password so the fresh-session
 * window opens, after which the gated call can be retried.
 */
export async function reauthenticate(password: string): Promise<ApiEnvelope<unknown>> {
  const token = getAccessToken();
  try {
    const res = await fetchWithTimeout(
      `${CORE_API_BASE_URL}/auth/security/reauthenticate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ password }),
        credentials: 'include',
      },
      15000
    );
    const json = await res.json().catch(() => null);
    return (json ?? { success: false, error: { code: 'REQUEST_FAILED', message: 'पुनः प्रमाणीकरण विफल रहा।' } }) as ApiEnvelope<unknown>;
  } catch {
    return { success: false, error: { code: 'NETWORK_ERROR', message: 'सर्वर से संपर्क नहीं हो सका।' } };
  }
}

/**
 * Signs out for real. Local state is cleared **first** so the UI can never
 * look signed in while the revoke request is in flight — waiting for the
 * network is what left a logged-out person sitting on /dashboard with a
 * "session could not be verified" card. The credentials are captured before
 * clearing so the server can still revoke the session (body + header), and
 * the revoke itself is allowed to fail: this device is already signed out.
 */
export async function logout(opts?: { silent?: boolean }): Promise<void> {
  const token = getAccessToken();
  // Pre-migration sessions may hold only a stored refresh token (no cookie
  // yet): send it so the server session is actually revoked.
  const legacyRefreshToken = getLegacyRefreshToken();
  if (opts?.silent) {
    clearAuthStateSilent();
  } else {
    clearAuthState();
  }
  try {
    await fetchWithTimeout(
      `${CORE_API_BASE_URL}/auth/logout`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {}),
        credentials: 'include',
        // The caller navigates away immediately after logout; keepalive lets the
        // revoke reach the gateway instead of being cancelled by the unload.
        keepalive: true,
      },
      2000
    );
  } catch {
    // Offline logout still clears this device; the session will expire server-side.
  }
}

export function saveApiKeyLocally(apiKey: string): void {
  setApiKey(apiKey);
}
