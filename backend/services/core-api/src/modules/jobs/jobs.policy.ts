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

/**
 * Not idempotent: a crashed attempt is re-claimed after its lease, and a re-run would
 * import or extract twice. Refused in queue mode until they are proven idempotent.
 */
export const QUEUE_UNSAFE_JOB_TYPES = new Set(['BULK_IMPORT', 'OCR_EXTRACT']);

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

/**
 * Canonical job type for a client-supplied one: Unicode NFKC, trimmed, upper
 * case, then looked up in the ALLOWED_JOB_TYPES allowlist. Returns null for
 * anything else (so astrology/paid types in any spelling, and unknown types,
 * can never reach the insert). Always store the returned canonical value.
 */
export function normalizeJobType(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const canonical = raw.normalize('NFKC').trim().toUpperCase();
  return ALLOWED_JOB_TYPES.has(canonical) ? canonical : null;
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

/** Payload keys only the server may set (compared lower case, letters and digits only). */
const SERVER_ONLY_KEYS = new Set(['owneruserid', 'ispublicreport', 'ispublic', 'public']);

/**
 * Job payload for a create call. The owner is the verified caller and the
 * report is always private: client-supplied owner and public/private flags, in
 * any spelling, are dropped and the server values are set afterwards.
 */
export function buildJobPayload(raw: unknown, ownerUserId: string): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!SERVER_ONLY_KEYS.has(key.toLowerCase().replace(/[^a-z0-9]/g, ''))) payload[key] = value;
    }
  }
  payload.ownerUserId = ownerUserId;
  payload.isPublicReport = false;
  return payload;
}
