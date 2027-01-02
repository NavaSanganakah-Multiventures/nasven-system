/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology deep report: one verified principal (user + tenant) for a request.
 *
 * The mounted astrology middleware sets only `astrologyAuth`, never `user` or
 * `orgId`, so identity and tenant are resolved here from that verified context
 * and re-checked against `organization_members` (is_active). There is no default
 * organization and no "first member" fallback: an unresolved tenant is refused.
 */

import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { verifySuperAdminDb } from '../../core/security/superadmin';

const ANONYMOUS_USER_ID = '00000000-0000-0000-0000-000000000000';

export interface ReportPrincipal {
  userId: string | null;
  /** Org claimed by the verified Bearer token. API keys carry none. */
  claimedOrgId: string | null;
  source: 'api' | 'dashboard' | 'unknown';
}

export type TenantResolution =
  | { ok: true; orgId: string }
  | { ok: false; code: 'TENANT_NOT_MEMBER' | 'TENANT_UNRESOLVED'; message: string };

export function getReportPrincipal(c: Context): ReportPrincipal {
  const user = c.get('user');
  const astroAuth = c.get('astrologyAuth') as
    | { userId?: string; orgId?: string | null; source?: 'api' | 'dashboard' }
    | undefined;
  const rawUserId = astroAuth?.userId || user?.userId || null;
  return {
    userId: rawUserId && rawUserId !== ANONYMOUS_USER_ID ? rawUserId : null,
    claimedOrgId: astroAuth ? astroAuth.orgId || null : user?.orgId || null,
    source: astroAuth?.source ?? 'unknown',
  };
}

/** Superadmin bypass: DB truth only, never the JWT claim, never via an API key. */
export async function isReportSuperAdmin(p: ReportPrincipal): Promise<boolean> {
  return Boolean(p.userId) && p.source !== 'api' && verifySuperAdminDb(p.userId as string);
}

/**
 * The org that owns a new report job. A claimed org must have an active
 * membership. Without a claim (API key) the user must have exactly one active
 * membership; zero or several is ambiguous and refused.
 */
export async function resolveReportTenant(userId: string, claimedOrgId: string | null): Promise<TenantResolution> {
  if (claimedOrgId) {
    const res = await db.query(
      'SELECT 1 FROM organization_members WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1',
      [userId, claimedOrgId]
    );
    return res.rows.length > 0
      ? { ok: true, orgId: claimedOrgId }
      : { ok: false, code: 'TENANT_NOT_MEMBER', message: 'Organization membership is not active.' };
  }
  const res = await db.query<{ org_id: string }>(
    'SELECT org_id FROM organization_members WHERE user_id = $1 AND is_active = TRUE LIMIT 2',
    [userId]
  );
  if (res.rows.length === 1) return { ok: true, orgId: res.rows[0].org_id };
  return {
    ok: false,
    code: 'TENANT_UNRESOLVED',
    message: 'Sign in with your dashboard account to export a PDF; no single organization could be resolved.',
  };
}

/** True when the user is an active member of the org (status/read checks). */
export async function isActiveOrgMember(userId: string, orgId: string): Promise<boolean> {
  const res = await db.query(
    'SELECT 1 FROM organization_members WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1',
    [userId, orgId]
  );
  return res.rows.length > 0;
}
