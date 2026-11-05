// Astrology NASA — Auth service (register / login / me / logout)
// Single universal auth gateway with cross-app SSO sync

import {
  CORE_API_BASE_URL,
  astroCall,
  setAccessToken,
  setRefreshToken,
  setApiKey,
  setStoredUser,
  clearAuthState,
} from './api-client';
import type { AuthUser, LoginResult, MeResult, ApiEnvelope } from './types';

export interface RegisterResult {
  message: string;
  apiKey: string;
}

export async function registerAccount(
  name: string,
  email: string,
  password: string
): Promise<ApiEnvelope<RegisterResult>> {
  try {
    const res = await fetch(`${CORE_API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: name, email, password }),
    });
    const json = await res.json();
    if (json.success && json.data) {
      if (json.data.tokens?.accessToken) {
        setAccessToken(json.data.tokens.accessToken);
      }
      if (json.data.tokens?.refreshToken) {
        setRefreshToken(json.data.tokens.refreshToken);
      }
      if (json.data.astrologyApiKey) {
        setApiKey(json.data.astrologyApiKey);
      }
      if (json.data.user) {
        setStoredUser({
          id: json.data.user.id,
          name: json.data.user.fullName || json.data.user.name,
          email: json.data.user.email,
          plan: 'free',
          api_key: json.data.astrologyApiKey,
        });
      }
      return {
        success: true,
        data: {
          message: 'Account created successfully',
          apiKey: json.data.astrologyApiKey || '',
        },
      };
    }
    return {
      success: false,
      error: {
        code: json.error?.code || 'REGISTRATION_FAILED',
        message: json.error?.message || 'Registration failed',
      },
    };
  } catch (err: any) {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: err.message || 'Network error during registration' },
    };
  }
}

export async function loginAccount(
  email: string,
  password: string
): Promise<ApiEnvelope<LoginResult>> {
  try {
    const res = await fetch(`${CORE_API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (json.success && json.data) {
      const token = json.data.tokens?.accessToken;
      if (token) setAccessToken(token);
      const refresh = json.data.tokens?.refreshToken;
      if (refresh) setRefreshToken(refresh);

      // Hydrate user profile & astrology details
      const meRes = await fetchMe();
      if (meRes.success && meRes.data) {
        setStoredUser<AuthUser>(meRes.data.user);
        if (meRes.data.user.api_key) setApiKey(meRes.data.user.api_key);
        return {
          success: true,
          data: {
            token: token || '',
            user: meRes.data.user,
          },
        };
      }

      const fallbackUser: AuthUser = {
        id: json.data.user.id,
        name: json.data.user.fullName || json.data.user.name,
        email: json.data.user.email,
        plan: 'free',
        api_key: null,
      };
      setStoredUser<AuthUser>(fallbackUser);
      return {
        success: true,
        data: {
          token: token || '',
          user: fallbackUser,
        },
      };
    }
    return {
      success: false,
      error: {
        code: json.error?.code || 'AUTH_FAILED',
        message: json.error?.message || 'Invalid email or password',
      },
    };
  } catch (err: any) {
    return {
      success: false,
      error: { code: 'NETWORK_ERROR', message: err.message || 'Network error during login' },
    };
  }
}

export async function fetchMe(): Promise<ApiEnvelope<MeResult>> {
  return astroCall<MeResult>('/auth/me', {}, 'bearer');
}

export function logout(): void {
  clearAuthState();
}

export function saveApiKeyLocally(apiKey: string): void {
  setApiKey(apiKey);
}
