// Core API client: base URL, token/session storage, request wrapper with Universal SSO support.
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
// Cross-Subdomain SSO Cookie Utilities (*.nasven.com)
// ---------------------------------------------------------------------------
export function getCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const hostname = window.location.hostname;
  if (hostname.endsWith('.nasven.com') || hostname === 'nasven.com') return '.nasven.com';
  if (hostname.endsWith('.navasanganakah.com') || hostname === 'navasanganakah.com') return '.navasanganakah.com';
  return '';
}

export function getCookie(name: string): string | null {
  if (typeof window === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
  return match ? decodeURIComponent(match[2]) : null;
}

export function setCookie(name: string, value: string, days = 30): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const secureStr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; expires=${expires}; SameSite=Lax${domainStr}${secureStr}`;
}

export function clearCookie(name: string): void {
  if (typeof window === 'undefined') return;
  const domain = getCookieDomain();
  const domainStr = domain ? `; domain=${domain}` : '';
  document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainStr}`;
}

// ---------------------------------------------------------------------------
// Token & session storage (Unified SSO)
// ---------------------------------------------------------------------------
// Session tokens live in memory only; the authoritative session is the
// HttpOnly nasven_access_token cookie, which JavaScript cannot read.
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;

export const getAccessToken = () => memoryAccessToken;

export const getRefreshToken = () => memoryRefreshToken;

export const setTokens = (accessToken: string, refreshToken?: string) => {
  memoryAccessToken = accessToken;
  if (refreshToken) memoryRefreshToken = refreshToken;
};

export const clearTokens = () => {
  if (typeof window === 'undefined') return;
  memoryAccessToken = null;
  memoryRefreshToken = null;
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
    credentials: 'include',
  });
}

let lmsRefreshPromise: Promise<string | null> | null = null;

async function executeLmsTokenRefresh(): Promise<string | null> {
  if (lmsRefreshPromise) return lmsRefreshPromise;
  lmsRefreshPromise = (async () => {
    try {
      // The refresh token is an HttpOnly cookie; the browser sends it for us.
      const r = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      if (r.ok) {
        const json = await r.json();
        const accessToken = json.data?.accessToken;
        if (accessToken) {
          setTokens(accessToken, json.data?.refreshToken || refreshToken);
          return accessToken;
        }
        // Browsers receive a rotated HttpOnly cookie, not a token in the body.
        return '';
      }
      return null;
    } catch {
      return null;
    } finally {
      lmsRefreshPromise = null;
    }
  })();

  return lmsRefreshPromise;
}

export async function withRefresh(path: string, options: RequestInit = {}): Promise<Response> {
  const res = await apiRequest(path, options);
  if (res.status !== 401) return res;

  const newAccessToken = await executeLmsTokenRefresh();
  if (newAccessToken) {
    return apiRequest(path, options);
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
