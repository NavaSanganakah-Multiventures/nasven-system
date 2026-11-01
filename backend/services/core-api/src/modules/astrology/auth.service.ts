/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Auth Service (register / login / me)
 * bcrypt hashing + in-house CryptoEngine JWT (reference used plain SHA-256,
 * upgraded per Rule 02 security constitution).
 */

import { db } from '../../core/db/pool';
import { CryptoEngine, TokenPayload } from '../../core/security/crypto';
import { generateApiKey } from './usage.service';

interface AstrologyUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  plan_type: string;
  created_at: string;
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: string;
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<{ message: string; apiKey: string }> {
  const emailNorm = email.trim().toLowerCase();

  const existing = await db.query('SELECT id FROM astrology_users WHERE email = $1', [emailNorm]);
  if (existing.rows.length > 0) {
    throw new Error('User with this email already exists.');
  }

  const passwordHash = await CryptoEngine.hashPassword(password);
  const apiKey = generateApiKey();

  await db.transaction(async (q) => {
    const userRes = await q(
      `INSERT INTO astrology_users (name, email, password_hash, plan_type)
       VALUES ($1, $2, $3, 'free') RETURNING id`,
      [name.trim(), emailNorm, passwordHash]
    );
    await q(
      `INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')`,
      [userRes.rows[0].id, apiKey]
    );
  });

  return { message: 'User registered successfully. You can now login.', apiKey };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; name: string; email: string; plan: string; api_key: string | null } }> {
  const emailNorm = email.trim().toLowerCase();

  const userRes = await db.query<AstrologyUserRow>(
    'SELECT id, name, email, password_hash, plan_type, created_at FROM astrology_users WHERE email = $1',
    [emailNorm]
  );
  const user = userRes.rows[0];
  if (!user || !(await CryptoEngine.comparePassword(password, user.password_hash))) {
    throw new Error('Invalid email or password.');
  }

  const token = CryptoEngine.signAccessToken({
    userId: user.id,
    email: user.email,
  } as TokenPayload);

  const keyRes = await db.query<{ api_key: string }>(
    `SELECT api_key FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [user.id]
  );

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan_type,
      api_key: keyRes.rows[0]?.api_key || null,
    },
  };
}

export interface MeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    plan: string;
    joined_at: string;
    api_key: string | null;
    api_key_status: string | null;
  };
  limits: { dashboard: number; api: number };
  usage: { month: string; api_calls: number; dashboard_calls: number };
}

export async function getMe(userId: string): Promise<MeResponse> {
  const userRes = await db.query<AstrologyUserRow & { dashboard_limit: number | null; api_limit: number | null }>(
    `SELECT u.id, u.name, u.email, u.plan_type, u.created_at, p.dashboard_limit, p.api_limit
       FROM astrology_users u
       LEFT JOIN astrology_plans p ON u.plan_type = p.name
      WHERE u.id = $1`,
    [userId]
  );
  const user = userRes.rows[0];
  if (!user) throw new Error('User not found');

  const keyRes = await db.query<{ api_key: string; status: string }>(
    `SELECT api_key, status FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [userId]
  );

  const month = new Date().toISOString().substring(0, 7);
  const usageRes = await db.query<{ source: string; count: string }>(
    'SELECT source, COUNT(*) AS count FROM astrology_api_usage WHERE user_id = $1 AND year_month = $2 GROUP BY source',
    [userId, month]
  );

  let apiCalls = 0;
  let dashboardCalls = 0;
  for (const row of usageRes.rows) {
    if (row.source === 'api') apiCalls = Number(row.count);
    if (row.source === 'dashboard') dashboardCalls = Number(row.count);
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan_type,
      joined_at: user.created_at,
      api_key: keyRes.rows[0]?.api_key || null,
      api_key_status: keyRes.rows[0]?.status || null,
    },
    limits: {
      dashboard: user.dashboard_limit !== null ? Number(user.dashboard_limit) : 100,
      api: user.api_limit !== null ? Number(user.api_limit) : 50,
    },
    usage: { month, api_calls: apiCalls, dashboard_calls: dashboardCalls },
  };
}