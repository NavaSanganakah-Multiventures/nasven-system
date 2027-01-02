/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Per-user and per-organization limits for the job types any authenticated
 * member may create (PDF_REPORT and the astrology reports). Without them one
 * member can fill the shared queue and the worker for everyone else.
 *
 * Counts come from system_jobs rows created in the last hour: those still
 * PENDING/PROCESSING (a job never runs longer than about 16 minutes, so a row
 * older than an hour is stuck and must not lock the member out) and all of them
 * for the hourly limit. Limits are env-tunable (env.jobs.ts, JOB_QUOTA_*).
 *
 * The count is only correct when it runs in the same transaction as the INSERT,
 * behind the per-organization advisory lock taken by createReportJob()
 * (jobs.create.ts). Do not call it from anywhere else to admit a job.
 */
import type { DbQueryResult } from '../../core/adapters/db';
import { getJobQuotaConfig, type JobQuotaConfig } from '../../core/config/env.jobs';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

/** Job types without an OWNER/ADMIN gate (mirror of jobs.policy.ts). */
export const QUOTA_JOB_TYPES = ['PDF_REPORT', 'ASTROLOGY_REPORT', 'ASTROLOGY_DEEP_REPORT'];

export interface QuotaError {
  status: 429;
  code: 'JOB_QUOTA_EXCEEDED';
  message: string;
}

const tooMany = (message: string): QuotaError => ({ status: 429, code: 'JOB_QUOTA_EXCEEDED', message });

/** Returns a 429 descriptor when the caller or organization is over a limit, else null. */
export async function checkJobQuota(
  query: Query,
  orgId: string,
  userId: string | null,
  jobType: string,
  cfg: JobQuotaConfig = getJobQuotaConfig()
): Promise<QuotaError | null> {
  if (!QUOTA_JOB_TYPES.includes(jobType)) return null;
  const res = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status IN ('PENDING', 'PROCESSING') AND payload->>'ownerUserId' = $2) AS user_active,
       COUNT(*) FILTER (WHERE status IN ('PENDING', 'PROCESSING')) AS org_active,
       COUNT(*) FILTER (WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour' AND payload->>'ownerUserId' = $2) AS user_hour,
       COUNT(*) FILTER (WHERE created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour') AS org_hour
     FROM system_jobs
     WHERE org_id = $1 AND job_type = ANY($3::text[])
       AND created_at > CURRENT_TIMESTAMP - INTERVAL '1 hour'`,
    [orgId, userId ?? '', QUOTA_JOB_TYPES]
  );
  const row = res.rows[0] || {};
  const n = (key: string) => Number(row[key]) || 0;
  if (userId && n('user_active') >= cfg.userActive) {
    return tooMany('You already have the maximum number of reports in progress. Wait for one to finish.');
  }
  if (n('org_active') >= cfg.orgActive) {
    return tooMany('Your organization has too many reports in progress. Try again shortly.');
  }
  if (userId && n('user_hour') >= cfg.userPerHour) {
    return tooMany('Hourly report limit reached. Try again later.');
  }
  if (n('org_hour') >= cfg.orgPerHour) {
    return tooMany('Your organization reached its hourly report limit. Try again later.');
  }
  return null;
}
