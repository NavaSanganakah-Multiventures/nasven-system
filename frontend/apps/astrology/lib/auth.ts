// Astrology NASA — Auth service (register / login / me / logout)
// Single universal auth gateway with cross-app SSO sync

import {
  CORE_API_BASE_URL,
  astroCall,
  getAccessToken,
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

/**
 * Read a JSON body without ever letting a non-JSON response reach the screen.
 *
 * On the Workers runtime a request to a bare IP (127.0.0.1) is refused by
 * Cloudflare with the plain-text body `error code: 1003`. `res.json()` then
 * throws `Unexpected token 'e', "error code: 1003 " is not valid JSON`, and that
 * raw message used to be shown to the user. An unreachable API is not a parse
 * error; it is a reachability error and must be named as one.
 */
type JsonRead = { json: Record<string, any> | null; reason: string | null };

async function readJson(res: Response): Promise<JsonRead> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) {
    return {
      json: null,
      reason: `API से JSON नहीं मिला (HTTP ${res.status}) — सर्वर तक पहुँच नहीं बनी।`,
    };
  }
  const json = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (!json) {
    return {
      json: null,
      reason: `API का जवाब पढ़ा नहीं जा सका (HTTP ${res.status})।`,
    };
  }
  return { json, reason: null };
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
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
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
  } catch (err) {
    // The detail stays in the console; the user gets a sentence, never a parser message.
    console.error('[astrology] registration request failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी। कृपया पुनः प्रयास करें।',
      },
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
    const { json, reason } = await readJson(res);
    if (!json) {
      return {
        success: false,
        error: {
          code: 'API_UNREACHABLE',
          message: reason || 'API तक पहुँच नहीं बनी। कृपया पुनः प्रयास करें।',
        },
      };
    }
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
  } catch (err) {
    // The detail stays in the console; the user gets a sentence, never a parser message.
    console.error('[astrology] login request failed', err);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'नेटवर्क त्रुटि — API तक पहुँच नहीं हो सकी। कृपया पुनः प्रयास करें।',
      },
    };
  }
}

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
 * Signs out for real: revoke the server-side session first, then clear local
 * state. Clearing only localStorage left the DB session and the `.nasven.com`
 * cookies alive, so the next request could quietly sign the user back in.
 */
export async function logout(): Promise<void> {
  const token = getAccessToken();
  try {
    await fetch(`${CORE_API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
  } catch {
    // Offline logout still clears this device; the session will expire server-side.
  }
  clearAuthState();
}

export function saveApiKeyLocally(apiKey: string): void {
  setApiKey(apiKey);
}
