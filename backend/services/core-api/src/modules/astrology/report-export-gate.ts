/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology deep report: entitlement gate for PDF export.
 *
 * Runs BEFORE any calculation or history/usage logging, so a refused request
 * never leaves birth details (PII) in `api_usage`, `astrology_calculation_history`
 * or `system_jobs`.
 */

import { Context } from 'hono';
import { verifySuperAdminDb } from '../../core/security/superadmin';
import { requireDeepReportAccess } from '../payments/entitlement.service';
import { fail } from './controller-utils';

const ANONYMOUS_USER_ID = '00000000-0000-0000-0000-000000000000';

export type ExportGateResult =
  | { allowed: true; ownerUserId: string }
  | { allowed: false; response: Response };

export async function checkPdfExportGate(c: Context): Promise<ExportGateResult> {
  const user = c.get('user');
  const astroAuth = c.get('astrologyAuth') as { userId?: string } | undefined;
  const rawUserId = astroAuth?.userId || user?.userId || null;
  const ownerUserId = rawUserId && rawUserId !== ANONYMOUS_USER_ID ? rawUserId : null;
  if (!ownerUserId) {
    return { allowed: false, response: fail(c, 'UNAUTHORIZED', 'Sign in required for PDF export', 401) };
  }
  // Superadmin bypass needs DB verification, not just the JWT claim.
  const isDbSuperAdmin = user?.isSuperAdmin === true && (await verifySuperAdminDb(user.userId));
  const access = await requireDeepReportAccess(ownerUserId, isDbSuperAdmin);
  if (access.allowed) return { allowed: true, ownerUserId };
  // 503 (export not available) stays distinct from 402 (payment required):
  // a payer must not be told to pay for an export that cannot be delivered.
  // The message is generic and never names the product or catalogue state.
  if (access.code === 'NOT_CONFIGURED') {
    return {
      allowed: false,
      response: fail(c, 'PDF_EXPORT_UNAVAILABLE', access.reason ?? 'PDF export unavailable', 503),
    };
  }
  return {
    allowed: false,
    response: fail(c, 'PAYMENT_REQUIRED', access.reason ?? 'Payment required', 402),
  };
}
