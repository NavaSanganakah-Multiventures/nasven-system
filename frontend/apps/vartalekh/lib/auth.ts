// VartaLekh — session identity (central gateway) + vartalekh extension profile.
//
// Auth *forms* (login, register, password reset) live on the account app and
// hand the SSO session back through the OIDC callback. This module only
// consumes that session: central identity from /api/v1/auth/me merged with
// the vartalekh profile (/api/v1/vartalekh/profile) extended fields
// (username, artist_status, account_status, profile role).

import {
  coreFetch,
  fetchWithTimeout,
  getCoreApiBaseUrl,
  getAccessToken,
  getLegacyRefreshToken,
  normalizeAuthUser,
  refreshAuthSession,
  vartalekhFetch,
  clearAuthState,
  clearAuthStateSilent,
} from './api-client';
import type { AuthUser, MeResult, ApiEnvelope } from './types';

/**
 * Returns the normalized current user, or an error envelope. The vartalekh
 * profile call is best-effort: central identity alone is enough to sign in,
 * the profile only adds extended fields when the backend provides them.
 */
export async function fetchMe(): Promise<ApiEnvelope<MeResult>> {
  // Cookie-only bootstrap (SSO session, nothing stored yet): mint an access
  // token from the HttpOnly refresh cookie first. Direct fetchMe callers
  // (dashboard pages) do not wait for AuthProvider, so this choke point must
  // refresh itself instead of relying on dispatch's tokenBefore retry gate.
  if (!getAccessToken()) {
    await refreshAuthSession();
  }
  let centralUser: AuthUser | null = null;
  try {
    const res = await coreFetch('/auth/me');
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      return {
        success: false,
        error: {
          code: typeof body?.code === 'string' ? body.code : 'AUTH_REQUIRED',
          message:
            typeof body?.error === 'string'
              ? body.error
              : 'आपका सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।',
        },
      };
    }
    const raw = await res.json().catch(() => null);
    centralUser = normalizeAuthUser(raw);
  } catch {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: 'नेटवर्क त्रुटि — सर्वर से सम्पर्क नहीं हो सका।' },
    };
  }

  let user = centralUser;
  try {
    const profileRes = await vartalekhFetch('/profile');
    if (profileRes.ok) {
      const profileRaw: any = await profileRes.json().catch(() => null);
      if (profileRaw) {
        // Backend shape: {user:{id,name,email,isSuperAdmin,...},
        // profile:{username,bio,role,artist_status,...}}.
        const profFields =
          profileRaw.profile && typeof profileRaw.profile === 'object' ? profileRaw.profile : {};
        const profileUser = normalizeAuthUser({
          user: { ...(profileRaw.user || profileRaw), ...profFields },
        });
        // Central identity/flags win; profile adds extended fields only, and
        // the display role is recomputed with the central superadmin flag.
        user = normalizeAuthUser({
          user: {
            ...profileUser,
            ...centralUser,
            username: profileUser.username ?? centralUser.username,
            bio: ((profileUser.bio as string | null) ?? (centralUser.bio as string | null) ?? null),
            role: centralUser.isSuperAdmin
              ? 'Admin'
              : (profFields.role as string | undefined) || profileUser.role || centralUser.role,
            artist_status: profileUser.artist_status ?? centralUser.artist_status,
            account_status: profileUser.account_status ?? centralUser.account_status,
          },
        });
      }
    }
  } catch {
    // Extended profile unavailable: central identity is enough.
  }

  return { success: true, data: { user } };
}

/**
 * Response-shaped variant of fetchMe for dashboard pages migrated from the
 * source auth-check + `res.ok`/`res.json()` pattern. The JSON
 * body is the normalized user object itself (with `role` and
 * `isSuperAdmin`), so existing checks like `userData.role !== 'Admin'`
 * keep working through normalizeAuthUser.
 */
export async function fetchMeResponse(): Promise<Response> {
  const res = await fetchMe();
  if (res.success && res.data?.user) {
    return new Response(JSON.stringify(res.data.user), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response(
    JSON.stringify({ error: res.error?.message || 'सत्र समाप्त हो गया है।' }),
    { status: 401, headers: { 'Content-Type': 'application/json' } }
  );
}

/**
 * Signs out for real. Local state is cleared first so the UI can never look
 * signed in while the revoke request is in flight (astrology pattern).
 */
export async function logout(opts?: { silent?: boolean }): Promise<void> {
  const token = getAccessToken();
  // Pre-migration sessions may hold only a stored refresh token (no cookie
  // yet): send it so the server session is actually revoked, not just the
  // local copy deleted.
  const legacyRefreshToken = getLegacyRefreshToken();
  if (opts?.silent) {
    clearAuthStateSilent();
  } else {
    clearAuthState();
  }
  try {
    await fetchWithTimeout(
      `${getCoreApiBaseUrl()}/auth/logout`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {}),
        credentials: 'include',
        keepalive: true,
      },
      2000
    );
  } catch {
    // Offline logout still clears this device; the session expires server-side.
  }
}
