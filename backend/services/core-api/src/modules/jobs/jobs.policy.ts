/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Job dispatch policy (extracted from jobs.controller.ts, Rule 12).
 * Audit 2026-12-13: dispatch previously accepted ANY jobType with an
 * unbounded payload from ANY authenticated user.
 */

import { verifySuperAdminDb } from '../../core/security/superadmin';

/** Job types the heavy worker actually executes (mirrors heavy-worker main.py). */
export const ALLOWED_JOB_TYPES = new Set([
  'PDF_INVOICE',
  'PDF_REPORT',
  'BULK_IMPORT',
  'OCR_EXTRACT',
  // ASTROLOGY_* is deliberately absent: paid reports are created only by the
  // entitlement-gated /api/v1/astrology/reports/deep route, never by this generic API.
]);

/** Types that need org OWNER/ADMIN (or DB-verified superadmin) — bulk data ops. */
const PRIVILEGED_JOB_TYPES = new Set(['PDF_INVOICE', 'BULK_IMPORT', 'OCR_EXTRACT']);

export const MAX_JOB_PAYLOAD_BYTES = 2 * 1024 * 1024;

export async function dbSuperAdmin(user: any): Promise<boolean> {
  return user?.isSuperAdmin ? verifySuperAdminDb(user.userId) : false;
}

export interface DispatchPolicyError {
  status: number;
  code: string;
  message: string;
}

/** Returns an error response descriptor, or null when dispatch is allowed. */
export async function validateJobDispatch(jobType: string, user: any): Promise<DispatchPolicyError | null> {
  if (!ALLOWED_JOB_TYPES.has(jobType)) {
    return { status: 400, code: 'VALIDATION_FAILED', message: 'Unsupported jobType' };
  }
  if (PRIVILEGED_JOB_TYPES.has(jobType)) {
    const privileged =
      user?.role === 'OWNER' || user?.role === 'ADMIN' || (await dbSuperAdmin(user));
    if (!privileged) {
      return {
        status: 403,
        code: 'FORBIDDEN',
        message: 'This job type requires organization OWNER/ADMIN privileges',
      };
    }
  }
  return null;
}

/**
 * Job payload for a dispatch call. The owner is always the authenticated caller:
 * a client-supplied ownerUserId is dropped, and without a caller id none is set
 * (the callback then fails the job instead of guessing an uploader).
 */
export function buildJobPayload(raw: unknown, user: any): Record<string, unknown> {
  const payload: Record<string, unknown> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {};
  delete payload.ownerUserId;
  if (typeof user?.userId === 'string') payload.ownerUserId = user.userId;
  return payload;
}
