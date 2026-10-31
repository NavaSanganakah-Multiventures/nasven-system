// Core API client: base URL, token/session storage, request wrapper.
// No mock fallback — failures return { success: false, message } honestly.

const RAW_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.nasven.com'
).replace(/\/+$/, '');

export const API_BASE_URL = `${RAW_URL}/api/v1`;
export const HEALTH_URL = `${RAW_URL}/health`;

export interface LmsUser {
  id: string;
  email: string;
  fullName: string;
  name?: string;
  role: string;
  orgId?: string;
  permissions?: string[];
  isSuperAdmin?: boolean;
}

// ---------------------------------------------------------------------------
// Token & session storage
// ---------------------------------------------------------------------------
export const getAccessToken = () =>
  typeof window !== 'undefined' ? localStorage.getItem('nasven_access_token') : null;

export const getRefreshToken = () =>
  typeof window !== 'undefined' ? localStorage.getItem('nasven_refresh_token') : null;

export const setTokens = (accessToken: string, refreshToken?: string) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem('nasven_access_token', accessToken);
  if (refreshToken) localStorage.setItem('nasven_refresh_token', refreshToken);
};

export const clearTokens = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('nasven_access_token');
  localStorage.removeItem('nasven_refresh_token');
  localStorage.removeItem('nasven_user');
  localStorage.removeItem('nasven_memberships');
  localStorage.removeItem('nasven_active_org');
};

export const getStoredUser = (): LmsUser | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('nasven_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const setStoredUser = (user: LmsUser) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nasven_user', JSON.stringify(user));
  }
};

// ---------------------------------------------------------------------------
// Multi-Org memberships storage (SaaS multi-tenant support)
// ---------------------------------------------------------------------------
export interface OrgMembership {
  orgId: string;
  orgName: string;
  orgType: string;
  role: string;
  verificationStatus: string;
  isActiveOrg: boolean;
  joinedAt: string | null;
}

export const getStoredMemberships = (): OrgMembership[] | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('nasven_memberships');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const setStoredMemberships = (memberships: OrgMembership[]) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nasven_memberships', JSON.stringify(memberships));
  }
};

// ---------------------------------------------------------------------------
// Request wrapper: Bearer token + x-org-id + single silent refresh retry.
// ---------------------------------------------------------------------------
export interface ApiResult {
  success: boolean;
  message?: string;
  [key: string]: any;
}

async function apiRequest(path: string, options: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  const token = getAccessToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const user = getStoredUser();
  if (user?.orgId) headers['x-org-id'] = user.orgId;

  return fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    headers,
  });
}

export async function withRefresh(path: string, options: RequestInit = {}): Promise<Response> {
  const res = await apiRequest(path, options);
  if (res.status !== 401) return res;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return res;
  try {
    const r = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (r.ok) {
      const json = await r.json();
      const accessToken = json.data?.accessToken;
      if (accessToken) {
        setTokens(accessToken, refreshToken);
        return apiRequest(path, options);
      }
    }
  } catch {
    // fall through to the original response
  }
  return res;
}

export async function parseResult(res: Response, fallbackMessage: string): Promise<ApiResult> {
  try {
    const json = await res.json();
    if (!res.ok) {
      return {
        success: false,
        message: json.error?.message || json.message || fallbackMessage,
      };
    }
    return { success: true, ...json };
  } catch {
    return { success: false, message: fallbackMessage };
  }
}

export const networkError = (): ApiResult => ({
  success: false,
  message: 'नेटवर्क त्रुटि — API से सम्पर्क नहीं हो सका। कृपया पुनः प्रयास करें।',
});