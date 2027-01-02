/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * The only producer of system_jobs rows for report-style jobs (Rule 12 module).
 *
 * Every entry point (POST /jobs/dispatch and the paid astrology report route)
 * calls createReportJob(), so payment, owner, tenant, quota and the public flag
 * are decided in one place:
 *  - ASTROLOGY_* types are paid: requireDeepReportAccess + an active tenant
 *    are checked here even if a caller forgot its own gate.
 *  - The owner is the verified caller and the tenant an org the caller is an
 *    active member of. Client owner/public flags are dropped (buildJobPayload).
 *  - Quota count and INSERT run in ONE transaction behind a per-organization
 *    pg_advisory_xact_lock. Without the lock two concurrent requests both see
 *    "2 of 3" and both insert. The lock is the smallest safe fix: it needs no
 *    schema change, is released on COMMIT/ROLLBACK and only serializes creators
 *    of the same organization.
 *  - Paid types consume one report unit (payments/entitlement.units.ts) in the
 *    same transaction. Lock order is: org quota advisory lock, quota count,
 *    payment rows (blocking SELECT ... FOR UPDATE, razorpay_orders then
 *    zoho_payment_sessions, each by created_at, id), INSERT of a NEW job row.
 *    Other writers never wait on a payment row while holding another one: the
 *    refund webhook locks one payment row; the worker callback, dispatcher and each
 *    reconcile sweep step lock ONE job row and then that job's ONE payment row
 *    (the sweep uses one transaction per job, see jobs.reconcile.ts), and
 *    createReportJob never locks an existing job row. So no lock cycle exists.
 *    No unit left => 402 PAYMENT_REQUIRED with error.reason REPORT_UNITS_EXHAUSTED
 *    (additive). A FAILED job gives its unit back exactly once (returnReportUnit).
 *    A DB-verified superadmin consumes nothing and has NULL entitlement columns.
 *  - The worker/queue is called after COMMIT. A retry is idempotent because the
 *    Cloud Task is named job-<jobId>; a row whose dispatch fails is marked FAILED
 *    by dispatchJobToWorker.
 */
import type { DbQueryResult } from '../../core/adapters/db';
import { db } from '../../core/db/pool';
import { requireDeepReportAccess } from '../payments/entitlement.service';
import { consumeReportUnit } from '../payments/entitlement.units';
import { resolveReportTenant } from '../astrology/report-tenant';
import { dispatchJobToWorker } from './jobs.dispatcher';
import { getDispatchMode } from '../../core/config/env.jobs';
import { ALLOWED_JOB_TYPES, buildJobPayload, MAX_JOB_PAYLOAD_BYTES, QUEUE_UNSAFE_JOB_TYPES } from './jobs.policy';
import { checkJobQuota, QUOTA_JOB_TYPES } from './jobs.quota';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;
type Transaction = <T>(work: (q: Query) => Promise<T>) => Promise<T>;

export interface CreateJobInput {
  /** Canonical job type (see normalizeJobType) or a paid ASTROLOGY_* type. */
  jobType: string;
  /** Untrusted or server-built payload. Owner and public flags are overwritten. */
  payload: unknown;
  /** Verified caller. Without it no job is created. */
  userId: string | null;
  /** Organization the caller's token claims (may be null for API keys). */
  claimedOrgId: string | null;
  /** DB-verified superadmin (never the JWT claim). */
  superAdmin: boolean;
}

export interface CreateJobDeps {
  transaction: Transaction;
  dispatch: typeof dispatchJobToWorker;
}

export type CreateJobResult =
  | { ok: true; jobId: string; orgId: string; payload: Record<string, unknown>; dispatched: boolean }
  | { ok: false; status: 400 | 401 | 402 | 403 | 413 | 429 | 503; code: string; message: string; reason?: string };

const UNITS_EXHAUSTED =
  'इस भुगतान की दोनों रिपोर्टें बन चुकी हैं। नई रिपोर्ट के लिए कृपया नया भुगतान करें। ' +
  'Both reports of this payment are used. Please make a new payment for another report.';
/** Machine-readable detail on the 402 (additive): the buyer paid, but no unit is left. */
export const REPORT_UNITS_EXHAUSTED = 'REPORT_UNITS_EXHAUSTED';

const fail = (status: 400 | 401 | 402 | 403 | 413 | 429 | 503, code: string, message: string, reason?: string): CreateJobResult => ({
  status, code, message, ok: false, ...(reason ? { reason } : {}),
});

/** The JSON body of a refused job. `reason` is additive and only set on the exhausted-units 402. */
export const jobRefusalBody = (r: Extract<CreateJobResult, { ok: false }>) => ({
  success: false,
  error: { code: r.code, message: r.message, ...(r.reason ? { reason: r.reason } : {}) },
});

export const isPaidJobType = (jobType: string) => jobType.startsWith('ASTROLOGY_');

const defaultDeps = (): CreateJobDeps => ({
  // The in-memory dev/test store has no real transactions and a single process, so it runs inline.
  transaction: work => (db.isMock ? work((sql, params) => db.query(sql, params)) : db.transaction(work)),
  dispatch: dispatchJobToWorker,
});

export async function createReportJob(
  input: CreateJobInput,
  deps: CreateJobDeps = defaultDeps()
): Promise<CreateJobResult> {
  const { jobType, userId, claimedOrgId, superAdmin } = input;
  const paid = isPaidJobType(jobType);
  if (!paid && !ALLOWED_JOB_TYPES.has(jobType)) return fail(400, 'VALIDATION_FAILED', 'Unsupported jobType');
  if (QUEUE_UNSAFE_JOB_TYPES.has(jobType) && getDispatchMode() === 'cloud-tasks') {
    return fail(400, 'JOB_TYPE_NOT_QUEUEABLE', 'This job type is not idempotent and is not available in queue mode');
  }
  if (!userId) return fail(401, 'UNAUTHORIZED', 'Sign in required to create a job');

  if (paid) {
    const access = await requireDeepReportAccess(userId, superAdmin);
    if (!access.allowed) {
      return access.code === 'NOT_CONFIGURED'
        ? fail(503, 'PDF_EXPORT_UNAVAILABLE', access.reason ?? 'PDF export unavailable')
        : fail(402, 'PAYMENT_REQUIRED', access.reason ?? 'Payment required');
    }
  }
  // A superadmin may run unpaid, non-astrology jobs in the org of their own token.
  let orgId: string;
  if (superAdmin && !paid && claimedOrgId) {
    orgId = claimedOrgId;
  } else {
    const tenant = await resolveReportTenant(userId, claimedOrgId);
    if (!tenant.ok) return fail(403, tenant.code, tenant.message);
    orgId = tenant.orgId;
  }

  const payload = buildJobPayload(input.payload, userId);
  if (JSON.stringify(payload).length > MAX_JOB_PAYLOAD_BYTES) {
    return fail(413, 'PAYLOAD_TOO_LARGE', 'Job payload exceeds the size limit');
  }

  const owner: string = userId;
  const created = await deps.transaction(async q => {
    if (QUOTA_JOB_TYPES.includes(jobType)) {
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', [`system_jobs_quota:${orgId}`]);
      const quota = await checkJobQuota(q, orgId, userId, jobType);
      if (quota) return quota;
    }
    const unit = paid && !superAdmin ? await consumeReportUnit(q, owner) : null;
    if (paid && !superAdmin && !unit) return { code: 'PAYMENT_REQUIRED' as const, message: UNITS_EXHAUSTED };
    const res = await q(
      `INSERT INTO system_jobs (org_id, job_type, payload, status, entitlement_source, entitlement_order_id)
       VALUES ($1, $2, $3, 'PENDING', $4, $5) RETURNING id`,
      [orgId, jobType, JSON.stringify(payload), unit?.source ?? null, unit?.orderId ?? null]
    );
    return { jobId: res.rows[0].id as string };
  });
  if ('code' in created) {
    const { code, message } = created as { code: string; message: string };
    return code === 'PAYMENT_REQUIRED' ? fail(402, code, message, REPORT_UNITS_EXHAUSTED) : fail(429, code, message);
  }

  const dispatched = await deps.dispatch({ jobId: created.jobId, orgId, jobType, payload });
  return { ok: true, jobId: created.jobId, orgId, payload, dispatched };
}
