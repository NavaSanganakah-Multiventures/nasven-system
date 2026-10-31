import {
  API_BASE_URL,
  HEALTH_URL,
  LmsUser,
  getAccessToken,
  getStoredUser,
  setStoredUser,
  setStoredMemberships,
  setTokens,
  clearTokens,
  withRefresh,
  parseResult,
  networkError,
} from './api-client';

// ---------------------------------------------------------------------------
// Auth APIs — real backend endpoints (no demo/offline fallback)
// ---------------------------------------------------------------------------
export const authAPI = {
  signup: async (data: { email: string; password: string; fullName?: string; name?: string }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/student/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          fullName: data.fullName || data.name || 'साधक',
        }),
      });
      const result = await parseResult(res, 'पंजीकरण विफल रहा।');
      if (result.success && result.data) {
        const tokens = result.data.tokens;
        if (tokens?.accessToken) {
          setTokens(tokens.accessToken, tokens.refreshToken);
          const mapped: LmsUser = {
            ...(result.data.user || {}),
            fullName:
              result.data.user?.name || result.data.user?.fullName || data.fullName || data.name || 'साधक',
            role: result.data.user?.role || 'student',
          };
          setStoredUser(mapped);
          return { success: true, token: tokens.accessToken, user: mapped };
        }
        return { success: true, message: result.message };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  login: async (data: { email: string; password: string }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, password: data.password }),
      });
      const result = await parseResult(res, 'लॉगिन विफल — ईमेल या पासवर्ड गलत है।');
      if (result.success && result.data) {
        const tokens = result.data.tokens;
        if (tokens?.accessToken) {
          setTokens(tokens.accessToken, tokens.refreshToken);
          const mapped: LmsUser = {
            ...(result.data.user || {}),
            fullName: result.data.user?.name || result.data.user?.fullName || data.email.split('@')[0],
            role: result.data.user?.role || 'student',
          };
          setStoredUser(mapped);
          // Multi-org: persist memberships list from the login response
          if (Array.isArray(result.data.memberships)) {
            setStoredMemberships(result.data.memberships);
          }
          return { success: true, token: tokens.accessToken, user: mapped };
        }
        return { success: false, message: 'प्रमाण-पत्र अप्राप्त — पुनः प्रयास करें।' };
      }
      return result;
    } catch {
      return networkError();
    }
  },

  me: async () => {
    const token = getAccessToken();
    if (!token) {
      const cached = getStoredUser();
      if (cached) return { success: true, data: cached };
      return { success: false, message: 'कोई सत्र नहीं' };
    }
    try {
      const res = await withRefresh('/auth/me');
      const result = await parseResult(res, 'सत्र सत्यापन विफल।');
      if (result.success) {
        const u = result.data?.user || result.user || result.data;
        if (u) {
          const mapped: LmsUser = {
            ...u,
            fullName: u.name || u.fullName || 'साधक',
            role: u.role || 'student',
          };
          setStoredUser(mapped);
          return { success: true, data: mapped };
        }
      }
      return result;
    } catch {
      return networkError();
    }
  },

  logout: async () => {
    try {
      await withRefresh('/auth/logout', { method: 'POST' });
    } catch {
      // logout is best-effort
    }
    clearTokens();
    return { success: true };
  },

  health: async () => {
    try {
      const res = await fetch(HEALTH_URL);
      return await res.json();
    } catch {
      return { status: 'offline' };
    }
  },
};