// Astrology NASA — Auth service (register / login / me / logout)

import {
  astroCall,
  setAccessToken,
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
  const res = await astroCall<RegisterResult>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify({ name, email, password }) },
    'public'
  );
  return res;
}

export async function loginAccount(
  email: string,
  password: string
): Promise<ApiEnvelope<LoginResult>> {
  const res = await astroCall<LoginResult>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
    'public'
  );
  if (res.success && res.data) {
    setAccessToken(res.data.token);
    setStoredUser<AuthUser>(res.data.user);
    if (res.data.user.api_key) setApiKey(res.data.user.api_key);
  }
  return res;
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