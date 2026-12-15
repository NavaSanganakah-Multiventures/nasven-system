// NASVEN Consult — session identity via the central auth gateway.
// Login/register/2FA/password forms live on account.nasven.com; this module
// consumes the session (/auth/me), logs out, and builds the OIDC entry URL.

import { coreCall, clearAuthState, getAccessToken, refreshAuthSession } from './api-client';

export interface AuthUser {
  userId: string;
  email: string;
  orgId: string | null;
  role: string | null;
}

export interface MeResult {
  userId: string;
  email: string;
  orgId: string | null;
  role: string | null;
  permissions?: string[];
}

/** GET /auth/me — current session identity. */
export async function fetchMe(): Promise<{ success: boolean; data?: MeResult; error?: { code: string; message: string } }> {
  // A live cookie can authenticate even when no token is stored (cross-app SSO):
  // mint an access token from the HttpOnly refresh cookie first.
  if (!getAccessToken()) {
    await refreshAuthSession();
  }
  return coreCall<MeResult>('/auth/me', {}, 'bearer');
}

/** POST /auth/logout — revoke server-side, clear local state. */
export async function logout(): Promise<void> {
  try {
    await coreCall<unknown>('/auth/logout', { method: 'POST', body: JSON.stringify({}) }, 'optional');
  } catch {
    // Network failure must never keep the person signed in locally.
  }
  clearAuthState();
}
