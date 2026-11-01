/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Auth Service (Unified SSO & Master User Sync)
 * 100% In-house Bcrypt, CryptoEngine JWT, single universal `users` table.
 */

import { db } from '../../core/db/pool';
import { AuthService } from '../auth/auth.service';
import { generateApiKey } from './usage.service';
export { getMe } from './profile.service';
export type { MeResponse } from './profile.service';

export interface AuthTokens {
  accessToken: string;
  expiresIn: string;
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ message: string; apiKey: string }> {
  const result = await AuthService.register({
    fullName: name,
    email,
    password,
  });

  return {
    message: 'User registered successfully. You can now login.',
    apiKey: result.astrologyApiKey || '',
  };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; name: string; email: string; plan: string; api_key: string | null } }> {
  const authResult = await AuthService.login(email, password);
  if ('requiresTwoFactor' in authResult) {
    throw new Error('2FA required. Please complete authentication via Central Auth.');
  }

  const keyRes = await db.query<{ api_key: string; plan_type: string }>(
    `SELECT api_key, plan_type FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [authResult.user.id]
  );
  let apiKey = keyRes.rows[0]?.api_key || null;
  const planType = keyRes.rows[0]?.plan_type || 'free';

  if (!apiKey) {
    apiKey = generateApiKey();
    await db.query(
      `INSERT INTO astrology_api_keys (user_id, api_key, status, plan_type) VALUES ($1, $2, 'active', 'free')`,
      [authResult.user.id, apiKey]
    );
  }

  return {
    token: authResult.tokens.accessToken,
    user: {
      id: authResult.user.id,
      name: authResult.user.fullName,
      email: authResult.user.email,
      plan: planType,
      api_key: apiKey,
    },
  };
}
