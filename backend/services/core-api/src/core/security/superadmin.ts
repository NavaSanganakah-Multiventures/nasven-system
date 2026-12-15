/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * DB-verified superadmin check — the JWT `isSuperAdmin` claim alone is never
 * sufficient authority (claims go stale up to the access-token TTL after a
 * demotion). Shared by rbacMiddleware and claim-only call sites (storage,
 * jobs, security settings) — audit 2026-12-13.
 */

import { db } from '../db/pool';

export async function verifySuperAdminDb(userId: string): Promise<boolean> {
  try {
    const res = await db.query<{ is_superadmin: boolean }>(
      'SELECT is_superadmin FROM users WHERE id = $1',
      [userId]
    );
    return Boolean(res.rows[0]?.is_superadmin);
  } catch {
    return false;
  }
}
