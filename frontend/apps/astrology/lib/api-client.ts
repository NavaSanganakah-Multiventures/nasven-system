// Astrology NASA — API client.
// ---------------------------------------------------------------------------
// DESIGN NOTE (भविष्य की गणित सेवा के लिए):
// Saare calculation calls isi file se hote hain. Jab hamari ALAG GANIT
// SERVICE (apna khud ka ganit code) banti hai, to sirf ASTRO_API_BASE_URL
// ya calculationBase() badalna hoga — UI me koi change nahi lagega.
// ---------------------------------------------------------------------------

import type { ApiEnvelope } from './types';

const RAW_URL = (
  process.env.NEXT_PUBLIC_ASTROLOGY_API_BASE_URL || 'https://api.nasven.com/api/v1/astrology'
).replace(/\/+$/, '');

export const ASTRO_API_BASE_URL = RAW_URL;

// Storage keys (module-specific — core LMS tokens se alag)
const ACCESS_TOKEN_KEY = 'astrology_nasa_access_token';
const USER_KEY = 'astrology_nasa_user';
const API_KEY_KEY = 'astrology_nasa_api_key';

// ---------------------------------------------------------------------------
// Auth state storage
// ---------------------------------------------------------------------------
export const getAccessToken = () =>
  typeof window !== 'undefined' ? localStorage.getItem(ACCESS_TOKEN_KEY) : null;

export const setAccessToken = (token: string | null) => {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(ACCESS_TOKEN_KEY, token);
  else localStorage.removeItem(ACCESS_TOKEN_KEY);
};

export const getApiKey = () =>
  typeof window !== 'undefined' ? localStorage.getItem(API_KEY_KEY) : null;

export const setApiKey = (key: string | null) => {
  if (typeof window === 'undefined') return;
  if (key) localStorage.setItem(API_KEY_KEY, key);
  else localStorage.removeItem(API_KEY_KEY);
};

export const getStoredUser = <T>(): T | null => {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const setStoredUser = <T>(user: T | null) => {
  if (typeof window === 'undefined') return;
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
};

export const clearAuthState = () => {
  setAccessToken(null);
  setApiKey(null);
  setStoredUser(null);
};

// ---------------------------------------------------------------------------
// Request wrapper
// ---------------------------------------------------------------------------
export type AuthMode = 'auto' | 'api-key' | 'bearer' | 'public';

async function astroFetch(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto'
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authMode !== 'public') {
    const apiKey = getApiKey();
    const token = getAccessToken();

    if (authMode === 'api-key' || (authMode === 'auto' && apiKey)) {
      headers['x-api-key'] = apiKey as string;
    } else if (authMode === 'bearer' || (authMode === 'auto' && token)) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  return fetch(`${ASTRO_API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    headers,
  });
}

export async function astroCall<T = unknown>(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto'
): Promise<ApiEnvelope<T>> {
  try {
    const res = await astroFetch(path, options, authMode);
    const json = (await res.json()) as ApiEnvelope<T>;
    if (!res.ok) {
      return {
        success: false,
        error: json.error || { code: `HTTP_${res.status}`, message: 'API request failed' },
      };
    }
    return json;
  } catch {
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — API से सम्पर्क नहीं हो सका। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

/** Raw fetch for non-JSON responses (SVG chart). */
export async function astroFetchRaw(
  path: string,
  options: RequestInit = {},
  authMode: AuthMode = 'auto'
): Promise<Response> {
  return astroFetch(path, options, authMode);
}