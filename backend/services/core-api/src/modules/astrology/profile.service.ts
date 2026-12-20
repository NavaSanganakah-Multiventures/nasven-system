/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Profile & Usage Service (getMe)
 */

import { db } from '../../core/db/pool';
import { SecurityAuditService } from '../auth/security-audit.service';
import { apiKeyLast4, currentMonthKey, generateApiKey, hashApiKey } from './usage.service';

export interface MeResponse {
  user: {
    id: string;
    name: string;
    email: string;
    plan: string;
    is_superadmin?: boolean;
    joined_at: string;
    api_key: string | null;
    api_key_last4: string | null;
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

  const keyRes = await db.query<{ api_key_last4: string | null; status: string; plan_type: string }>(
    `SELECT api_key_last4, status, plan_type FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
    [userId]
  );
  const keyRow = keyRes.rows[0];
  // Hashes only at rest (migration 0064): the plaintext secret is returned
  // exactly once — here when this call created the row, or from the
  // regenerate endpoint. Every other read is masked (last4).
  let apiKey: string | null = null;
  let keyLast4: string | null = keyRow?.api_key_last4 || null;
  let keyStatus = keyRow?.status || 'active';
  const planType = keyRow?.plan_type || 'free';

  if (!keyRow) {
    // First-ever profile load can race itself (AuthProvider mount + dashboard
    // + API page all call /profile). ON CONFLICT DO NOTHING mirrors
    // resolvePlanInfo: the loser re-reads the winner's masked row instead of
    // 500ing on the unique constraint.
    const candidate = generateApiKey();
    const inserted = await db.query<{ api_key_last4: string; status: string }>(
      `INSERT INTO astrology_api_keys (user_id, api_key_hash, api_key_last4, status, plan_type)
       VALUES ($1, $2, $3, 'active', 'free') ON CONFLICT DO NOTHING RETURNING api_key_last4, status`,
      [userId, hashApiKey(candidate), apiKeyLast4(candidate)]
    );
    if (inserted.rows[0]) {
      apiKey = candidate;
      keyLast4 = inserted.rows[0].api_key_last4 || apiKeyLast4(candidate);
      keyStatus = inserted.rows[0].status || keyStatus;
    } else {
      const againRes = await db.query<{ api_key_last4: string | null; status: string }>(
        `SELECT api_key_last4, status FROM astrology_api_keys WHERE user_id = $1 AND status = 'active' ORDER BY created_at ASC LIMIT 1`,
        [userId]
      );
      if (againRes.rows[0]) {
        keyLast4 = againRes.rows[0].api_key_last4;
        keyStatus = againRes.rows[0].status || keyStatus;
      }
    }
  }

  const planRes = await db.query<{ dashboard_limit: number; api_limit: number }>(
    'SELECT dashboard_limit, api_limit FROM astrology_plans WHERE name = $1',
    [planType]
  );
  const planLimits = planRes.rows[0] || { dashboard_limit: 100, api_limit: 50 };

  // Same month key the usage logger writes, so the reported counters can
  // never drift from the rows they count.
  const month = currentMonthKey();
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
      api_key_last4: keyLast4,
      api_key_status: keyStatus,
    },
    limits: {
      dashboard: Number(planLimits.dashboard_limit ?? 100),
      api: Number(planLimits.api_limit ?? 50),
    },
    usage: { month, api_calls: apiCalls, dashboard_calls: dashboardCalls },
  };
}

export interface RegeneratedApiKey {
  apiKey: string;
  apiKeyLast4: string;
  planType: string;
}

/**
 * Rotates the caller's API key: the active row's digest is replaced in place
 * (the old key stops working immediately) and its plan tier carries over.
 * The plaintext is returned exactly once — afterwards only its hash and
 * last4 survive anywhere.
 */
export async function regenerateApiKey(
  userId: string,
  context: { ipAddress?: string; userAgent?: string } = {}
): Promise<RegeneratedApiKey> {
  const userRes = await db.query<{ email: string }>(
    'SELECT email FROM users WHERE id = $1',
    [userId]
  );
  const email = userRes.rows[0]?.email;
  if (!email) throw new Error('User not found');

  const fresh = generateApiKey();
  const updated = await db.query<{ plan_type: string }>(
    `UPDATE astrology_api_keys
        SET api_key_hash = $2, api_key_last4 = $3
      WHERE user_id = $1 AND status = 'active'
      RETURNING plan_type`,
    [userId, hashApiKey(fresh), apiKeyLast4(fresh)]
  );

  let planType = updated.rows[0]?.plan_type || 'free';
  if (updated.rows.length === 0) {
    await db.query(
      `INSERT INTO astrology_api_keys (user_id, api_key_hash, api_key_last4, status, plan_type)
       VALUES ($1, $2, $3, 'active', $4)`,
      [userId, hashApiKey(fresh), apiKeyLast4(fresh), planType]
    );
  }

  void SecurityAuditService.recordEvent({
    userId,
    email,
    eventType: 'API_KEY_REGENERATED',
    severity: 'INFO',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: { api_key_last4: apiKeyLast4(fresh) },
  }).catch(() => {});

  return { apiKey: fresh, apiKeyLast4: apiKeyLast4(fresh), planType };
}
