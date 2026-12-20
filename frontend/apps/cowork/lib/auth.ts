// NASVEN Cowork — session identity.
//
// Auth *forms* (login, register + email verification, 2FA, password reset)
// live on the account app (account.nasven.com) and hand the SSO session back
// through the .nasven.com cookies. This module only consumes that session:
// it reads the cowork profile from core-api and signs out for real.

import {
  CORE_API_BASE_URL,
  fetchWithTimeout,
  getAccessToken,
  getLegacyRefreshToken,
  clearAuthState,
  clearAuthStateSilent,
} from './api-client';
import type { ApiEnvelope, MeResult } from './types';

interface CoworkMePayload {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  orgId?: string | null;
  isSuperAdmin?: boolean;
  joinedAt?: string | null;
}

/**
 * Reads the signed-in person from core-api. Cowork deliberately has no user
 * store of its own (single login, Rule 02 §5.3); `/cowork/me` returns the
 * central `users` row plus the active org membership.
 */
export async function fetchMe(): Promise<ApiEnvelope<MeResult>> {
  const token = getAccessToken();
  try {
    const res = await fetchWithTimeout(
      `${CORE_API_BASE_URL}/cowork/me`,
      {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
      },
      15000
    );
    const json = (await res.json().catch(() => null)) as ApiEnvelope<CoworkMePayload> | null;
    if (!json) {
      return {
        success: false,
        error: { code: 'REQUEST_FAILED', message: 'प्रोफ़ाइल प्राप्त नहीं हो सकी।' },
      };
    }
    if (!res.ok || !json.success || !json.data) {
      return {
        success: false,
        error: json.error ?? { code: `HTTP_${res.status}`, message: `HTTP ${res.status}` },
      };
    }
    const me = json.data;
    return {
      success: true,
      data: {
        user: {
          id: me.id,
          name: me.name,
          email: me.email,
          role: me.role ?? null,
          orgId: me.orgId ?? null,
          isSuperAdmin: Boolean(me.isSuperAdmin),
          joinedAt: me.joinedAt ?? null,
        },
      },
    };
  } catch {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'सर्वर से संपर्क नहीं हो सका।' },
    };
  }
}

/**
 * Signs out for real. Local state is cleared **first** so the UI can never
 * look signed in while the revoke request is in flight. The credentials are
 * captured before clearing so the server can still revoke the session (body +
 * header), and the revoke itself is allowed to fail: this device is already
 * signed out.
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
