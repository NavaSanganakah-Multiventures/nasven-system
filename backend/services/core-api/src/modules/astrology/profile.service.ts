/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Profile & Usage Service (getMe)
 */

import { db } from '../../core/db/pool';
import { generateApiKey } from './usage.service';

interface AstrologyUserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  plan_type: string;
  created_at: string;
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
  let userRes = await db.query<AstrologyUserRow & { dashboard_limit: number | null; api_limit: number | null }>(
    `SELECT u.id, u.name, u.email, u.plan_type, u.created_at, p.dashboard_limit, p.api_limit
       FROM astrology_users u
       LEFT JOIN astrology_plans p ON u.plan_type = p.name
      WHERE u.id = $1`,
    [userId]
  );
  let user = userRes.rows[0];

  if (!user) {
    const coreUserRes = await db.query<{ id: string; full_name: string; email: string; password_hash: string }>(
      'SELECT id, full_name, email, password_hash FROM users WHERE id = $1',
      [userId]
    );
    const coreUser = coreUserRes.rows[0];
    if (!coreUser) throw new Error('User not found');

    const apiKey = generateApiKey();
    await db.transaction(async (q) => {
      await q(
        `INSERT INTO astrology_users (id, name, email, password_hash, plan_type)
         VALUES ($1, $2, $3, $4, 'free')
         ON CONFLICT (email) DO UPDATE SET id = EXCLUDED.id, password_hash = EXCLUDED.password_hash`,
        [coreUser.id, coreUser.full_name, coreUser.email.toLowerCase(), coreUser.password_hash]
      );
      await q(
        `INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')
         ON CONFLICT DO NOTHING`,
        [coreUser.id, apiKey]
      );
    });

    userRes = await db.query<AstrologyUserRow & { dashboard_limit: number | null; api_limit: number | null }>(
      `SELECT u.id, u.name, u.email, u.plan_type, u.created_at, p.dashboard_limit, p.api_limit
         FROM astrology_users u
         LEFT JOIN astrology_plans p ON u.plan_type = p.name
        WHERE u.id = $1`,
      [userId]
    );
    user = userRes.rows[0];
  }

  let keyRes = await db.query<{ api_key: string; status: string }>(
    `SELECT api_key, status FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [userId]
  );
  let apiKey = keyRes.rows[0]?.api_key || null;
  let keyStatus = keyRes.rows[0]?.status || 'active';

  if (!apiKey) {
    apiKey = generateApiKey();
    await db.query(`INSERT INTO astrology_api_keys (user_id, api_key, status) VALUES ($1, $2, 'active')`, [userId, apiKey]);
  }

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
      api_key: apiKey,
      api_key_status: keyStatus,
    },
    limits: {
      dashboard: user.dashboard_limit !== null ? Number(user.dashboard_limit) : 100,
      api: user.api_limit !== null ? Number(user.api_limit) : 50,
    },
    usage: { month, api_calls: apiCalls, dashboard_calls: dashboardCalls },
  };
}
