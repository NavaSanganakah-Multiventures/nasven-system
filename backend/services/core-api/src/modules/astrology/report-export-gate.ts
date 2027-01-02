/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology deep report: entitlement gate for PDF export.
 *
 * Runs BEFORE any calculation or history/usage logging, so a refused request
 * never leaves birth details (PII) in `api_usage`, `astrology_calculation_history`
 * or `system_jobs`.
 */

import { Context } from 'hono';
import { requireDeepReportAccess } from '../payments/entitlement.service';
import { fail } from './controller-utils';
import { getReportPrincipal, isReportSuperAdmin, resolveReportTenant } from './report-tenant';

export type ExportGateResult =
  | { allowed: true; ownerUserId: string; orgId: string }
  | { allowed: false; response: Response };

export async function checkPdfExportGate(c: Context): Promise<ExportGateResult> {
  const principal = getReportPrincipal(c);
  const ownerUserId = principal.userId;
  if (!ownerUserId) {
    return { allowed: false, response: fail(c, 'UNAUTHORIZED', 'Sign in required for PDF export', 401) };
  }
  // Superadmin bypass needs DB verification, not just the JWT claim.
  const access = await requireDeepReportAccess(ownerUserId, await isReportSuperAdmin(principal));
  if (access.allowed) {
    // The job's tenant is the payer's own verified organization, never a default.
    const tenant = await resolveReportTenant(ownerUserId, principal.claimedOrgId);
    if (!tenant.ok) return { allowed: false, response: fail(c, tenant.code, tenant.message, 403) };
    return { allowed: true, ownerUserId, orgId: tenant.orgId };
  }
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
