/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Owner-bound job list/status (GET /jobs, GET /jobs/:id).
 *
 * A job belongs to the user in payload.ownerUserId, not to the whole
 * organization: report jobs carry birth details and a private PDF. So a same-org
 * peer, a revoked member, a caller without an org (API key) and any ownerless
 * legacy row all get nothing (404, existence is not revealed). The single
 * reviewed exception is a DB-verified superadmin, who sees every job but only
 * through the same DTO. The DTO never contains payload, result, error text or
 * birth data, and the output file id only goes to the job's own owner.
 */
import type { Context } from 'hono';
import { db } from '../../core/db/pool';
import { isActiveOrgMember } from '../astrology/report-tenant';
import { dbSuperAdmin } from './jobs.policy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const COLUMNS = `id, job_type, status, created_at, updated_at, output_file_id,
  payload->>'ownerUserId' AS owner_user_id`;

export interface JobDto {
  id: string;
  type: string;
  status: string;
  createdAt: unknown;
  updatedAt: unknown;
  outputFileId: string | null;
}

export function toJobDto(row: Record<string, any>, callerId: string): JobDto {
  return {
    id: row.id,
    type: row.job_type,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    outputFileId: row.owner_user_id && row.owner_user_id === callerId ? row.output_file_id ?? null : null,
  };
}

const notFound = (c: Context) =>
  c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Job not found' } }, 404);

/** Resolves who may read: null means "deny". */
async function readScope(c: Context): Promise<{ userId: string; orgId: string | null; admin: boolean } | null> {
  const user = c.get('user');
  const userId = typeof user?.userId === 'string' ? user.userId : null;
  if (!userId) return null;
  if (await dbSuperAdmin(user)) return { userId, orgId: null, admin: true };
  const orgId = c.get('orgId') || user?.orgId;
  if (typeof orgId !== 'string' || !orgId || !(await isActiveOrgMember(userId, orgId))) return null;
  return { userId, orgId, admin: false };
}

export async function listOwnedJobs(c: Context) {
  try {
    const scope = await readScope(c);
    if (!scope) {
      return c.json(
        { success: false, error: { code: 'ORG_REQUIRED', message: 'Active organization membership required' } },
        403
      );
    }
    const res = scope.admin
      ? await db.query(`SELECT ${COLUMNS} FROM system_jobs ORDER BY created_at DESC LIMIT 100`, [])
      : await db.query(
          `SELECT ${COLUMNS} FROM system_jobs
           WHERE org_id = $1 AND payload->>'ownerUserId' = $2
           ORDER BY created_at DESC LIMIT 50`,
          [scope.orgId, scope.userId]
        );
    const data = res.rows.map(row => toJobDto(row, scope.userId));
    return c.json({ success: true, total: data.length, data });
  } catch (err: any) {
    console.error('[JOBS] listJobs failed:', err?.message);
    return c.json({ success: false, error: { code: 'QUERY_FAILED', message: 'Failed to list jobs' } }, 500);
  }
}

export async function getOwnedJob(c: Context) {
  try {
    const jobId = c.req.param('job_id') || '';
    const scope = UUID.test(jobId) ? await readScope(c) : null;
    if (!scope) return notFound(c);
    const res = scope.admin
      ? await db.query(`SELECT ${COLUMNS} FROM system_jobs WHERE id = $1`, [jobId])
      : await db.query(
          `SELECT ${COLUMNS} FROM system_jobs
           WHERE id = $1 AND org_id = $2 AND payload->>'ownerUserId' = $3`,
          [jobId, scope.orgId, scope.userId]
        );
    if (res.rows.length === 0) return notFound(c);
    return c.json({ success: true, data: toJobDto(res.rows[0], scope.userId) });
  } catch (err: any) {
    console.error('[JOBS] getJobStatus failed:', err?.message);
    return c.json(
      { success: false, error: { code: 'QUERY_FAILED', message: 'Failed to load job status' } },
      500
    );
  }
}
