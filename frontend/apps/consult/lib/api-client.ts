// NASVEN Consult — API client for astrologer marketplace.
// Talks to the same api.nasven.com backend as the astrology app.

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export function getApiBase(): string {
  if (typeof window !== 'undefined') {
    return process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, '') || '/api/v1/astrology';
  }
  const origin = process.env.NASVEN_API_ORIGIN || process.env.INTERNAL_BACKEND_URL || 'http://127.0.0.1:3000';
  return `${origin.replace(/\/+$/, '')}/api/v1/astrology`;
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match ? decodeURIComponent(match[1].trim()) : null;
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}

export async function apiCall<T>(
  path: string,
  init: RequestInit = {},
  auth: 'public' | 'bearer' | 'optional' = 'public'
): Promise<ApiEnvelope<T>> {
  const base = getApiBase();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) ?? {}),
  };
  const token = getCookie('nasven_access_token');
  if ((auth === 'bearer' || auth === 'optional') && token) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.success) {
      return { success: true, data: body.data };
    }
    return {
      success: false,
      error: { code: body?.error?.code ?? 'API_ERROR', message: body?.error?.message ?? 'सर्वर त्रुटि।' },
    };
  } catch {
    return { success: false, error: { code: 'NETWORK', message: 'नेटवर्क त्रुटि — कृपया पुनः प्रयास करें।' } };
  }
}
