/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Auth Service (Unified SSO & Master User Sync)
 * 100% In-house Bcrypt, CryptoEngine JWT, bidirectional core `users` synchronization.
 */

import { db } from '../../core/db/pool';
import { CryptoEngine, TokenPayload } from '../../core/security/crypto';
import { generateApiKey } from './usage.service';
export { getMe } from './profile.service';
export type { MeResponse } from './profile.service';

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

  const existingAstro = await db.query('SELECT id FROM astrology_users WHERE email = $1', [emailNorm]);
  const existingCore = await db.query('SELECT id FROM users WHERE email = $1', [emailNorm]);

  if (existingAstro.rows.length > 0 || existingCore.rows.length > 0) {
    throw new Error('User with this email already exists. Please login.');
  }

  const passwordHash = await CryptoEngine.hashPassword(password);
  const apiKey = generateApiKey();

  await db.transaction(async (q) => {
    const userRes = await q(
      `INSERT INTO users (email, password_hash, full_name, is_verified)
       VALUES ($1, $2, $3, TRUE) RETURNING id`,
      [emailNorm, passwordHash, name.trim()]
    );
    const userId = userRes.rows[0].id;

    const masterOrg = await q(
      `SELECT id FROM organizations WHERE slug = 'navasanganakah' OR is_active = TRUE ORDER BY created_at ASC LIMIT 1`
    );
    const orgId = masterOrg.rows[0]?.id || '00000000-0000-0000-0000-000000000001';
    await q(
      `INSERT INTO organization_members (org_id, user_id, role, permissions)
       VALUES ($1, $2, 'STUDENT', '["lms:read", "lms:student"]'::jsonb)
       ON CONFLICT (org_id, user_id) DO NOTHING`,
      [orgId, userId]
    );

    await q(
      `INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
       VALUES ($1, $2, $3, $4, 'free')`,
      [userId, name.trim(), emailNorm, passwordHash]
    );
    await q(
      `INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')`,
      [userId, apiKey]
    );
  });

  return { message: 'User registered successfully. You can now login.', apiKey };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ token: string; user: { id: string; name: string; email: string; plan: string; api_key: string | null } }> {
  const emailNorm = email.trim().toLowerCase();

  let userRes = await db.query<AstrologyUserRow>(
    'SELECT id, name, email, password_hash, plan_type, created_at FROM astrology_users WHERE email = $1',
    [emailNorm]
  );
  let user = userRes.rows[0];

  if (!user) {
    const coreUserRes = await db.query<{ id: string; full_name: string; email: string; password_hash: string }>(
      'SELECT id, full_name, email, password_hash FROM users WHERE email = $1',
      [emailNorm]
    );
    const coreUser = coreUserRes.rows[0];
    if (!coreUser || !(await CryptoEngine.comparePassword(password, coreUser.password_hash))) {
      throw new Error('Invalid email or password.');
    }

    const apiKey = generateApiKey();
    await db.transaction(async (q) => {
      await q(
        `INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
         VALUES ($1, $2, $3, $4, 'free')
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
        [coreUser.id, coreUser.full_name, emailNorm, coreUser.password_hash]
      );
      await q(
        `INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')
         ON CONFLICT DO NOTHING`,
        [coreUser.id, apiKey]
      );
    });

    user = {
      id: coreUser.id,
      name: coreUser.full_name,
      email: coreUser.email,
      password_hash: coreUser.password_hash,
      plan_type: 'free',
      created_at: new Date().toISOString(),
    };
  } else {
    let match = await CryptoEngine.comparePassword(password, user.password_hash);
    if (!match) {
      const coreUser = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE email = $1', [emailNorm]);
      if (coreUser.rows[0] && await CryptoEngine.comparePassword(password, coreUser.rows[0].password_hash)) {
        match = true;
        await db.query('UPDATE astrology_users SET password_hash = $1 WHERE id = $2', [coreUser.rows[0].password_hash, user.id]);
      }
    }
    if (!match) {
      throw new Error('Invalid email or password.');
    }
  }

  const token = CryptoEngine.signAccessToken({
    userId: user.id,
    email: user.email,
  } as TokenPayload);

  let keyRes = await db.query<{ api_key: string }>(
    `SELECT api_key FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [user.id]
  );
  let apiKey = keyRes.rows[0]?.api_key || null;
  if (!apiKey) {
    apiKey = generateApiKey();
    await db.query(`INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')`, [user.id, apiKey]);
  }

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      plan: user.plan_type,
      api_key: apiKey,
    },
  };
}
