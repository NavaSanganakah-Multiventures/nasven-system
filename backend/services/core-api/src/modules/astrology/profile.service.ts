/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Profile & Usage Service (getMe)
 */

import { db } from '../../core/db/pool';
import { generateApiKey } from './usage.service';

export interface MeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    plan: string;
    is_superadmin?: boolean;
    joined_at: string;
    api_key: string | null;
    api_key_status: string | null;
  };
  limits: { dashboard: number; api: number };
  usage: { month: string; api_calls: number; dashboard_calls: number };
}

export async function getMe(userId: string): Promise<MeResponse> {
  const userRes = await db.query<{
    id: string;
    full_name: string;
    email: string;
    is_superadmin: boolean;
    created_at: string;
  }>('SELECT id, full_name, email, is_superadmin, created_at FROM users WHERE id = $1', [userId]);
  const user = userRes.rows[0];
  if (!user) throw new Error('User not found');

  const keyRes = await db.query<{ api_key: string; status: string; plan_type: string }>(
    `SELECT api_key, status, plan_type FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [userId]
  );
  const keyRow = keyRes.rows[0];
  let apiKey = keyRow?.api_key || null;
  let keyStatus = keyRow?.status || 'active';
  const planType = keyRow?.plan_type || 'free';

  if (!apiKey) {
    // First-ever profile load can race itself (AuthProvider mount + dashboard
    // + API page all call /profile). ON CONFLICT DO NOTHING mirrors
    // resolvePlanInfo: the loser re-reads the winner's key instead of 500ing
    // on the unique constraint.
    const candidate = generateApiKey();
    const inserted = await db.query<{ api_key: string; status: string }>(
      `INSERT INTO astrology_api_keys (user_id, api_key, status, plan_type)
       VALUES ($1, $2, 'active', 'free') ON CONFLICT DO NOTHING RETURNING api_key, status`,
      [userId, candidate]
    );
    if (inserted.rows[0]) {
      apiKey = inserted.rows[0].api_key;
      keyStatus = inserted.rows[0].status || keyStatus;
    } else {
      const againRes = await db.query<{ api_key: string; status: string }>(
        `SELECT api_key, status FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
        [userId]
      );
      apiKey = againRes.rows[0]?.api_key || candidate;
      if (againRes.rows[0]) keyStatus = againRes.rows[0].status || keyStatus;
    }
  }

  const planRes = await db.query<{ dashboard_limit: number; api_limit: number }>(
    'SELECT dashboard_limit, api_limit FROM astrology_plans WHERE name = $1',
    [planType]
  );
  const planLimits = planRes.rows[0] || { dashboard_limit: 100, api_limit: 50 };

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
      name: user.full_name,
      email: user.email,
      plan: planType,
      is_superadmin: Boolean(user.is_superadmin),
      joined_at: user.created_at,
      api_key: apiKey,
      api_key_status: keyStatus,
    },
    limits: {
      dashboard: Number(planLimits.dashboard_limit ?? 100),
      api: Number(planLimits.api_limit ?? 50),
    },
    usage: { month, api_calls: apiCalls, dashboard_calls: dashboardCalls },
  };
}
