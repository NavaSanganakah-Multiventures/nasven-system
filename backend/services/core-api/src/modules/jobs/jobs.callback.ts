/**
 * Worker completion persistence. Lock the existing job before registering media.
 * A committed COMPLETED job is immutable on repeated or late callbacks.
 */
import type { DbQueryResult } from '../../core/adapters/db';
import { assertFence, CallbackRejected, checkOutput } from './jobs.callback-guard';
import { reconsumeReportUnit, returnReportUnit } from '../payments/entitlement.units';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;
export type CallbackTransaction = <T>(work: (q: Query) => Promise<T>) => Promise<T>;

interface CallbackInput {
  jobId: string;
  status: 'FAILED' | 'COMPLETED';
  result: Record<string, any>;
  outputFileId: string | null;
  errorMessage: unknown;
  /** Fencing token and attempt the worker received from the claim. */
  claimToken: string;
  attempt: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class OwnerNotResolvable extends Error {}

const isAstrology = (job: Record<string, any>) => typeof job.job_type === 'string' && job.job_type.startsWith('ASTROLOGY_');

async function registerGeneratedFile(q: Query, job: Record<string, any>, result: Record<string, any>): Promise<string> {
  const payload = job.payload || {};
  let uploaderId: string | undefined;
  if (isAstrology(job)) {
    // #976: paid reports need the exact ownerUserId, still an active member of the
    // job's own org. No user-table shortcut and no legacy client ids.
    const owner = payload.ownerUserId;
    if (typeof owner === 'string' && UUID.test(owner)) {
      uploaderId = (await q(
        'SELECT user_id FROM organization_members WHERE org_id = $1 AND user_id = $2::uuid AND is_active = TRUE LIMIT 1',
        [job.org_id, owner]
      )).rows[0]?.user_id;
    }
  } else if (typeof payload.ownerUserId === 'string' && UUID.test(payload.ownerUserId)) {
    // #977: ownerUserId is set by Core from the authenticated caller (JobsController).
    // That user may be a superadmin who is not in the job's org, so it only has to exist.
    uploaderId = (await q('SELECT id FROM users WHERE id = $1::uuid LIMIT 1', [payload.ownerUserId])).rows[0]?.id;
  } else {
    // userId / uploadedBy come from the client payload, so they must be org members.
    const legacy = payload.userId || payload.uploadedBy;
    if (typeof legacy === 'string' && UUID.test(legacy)) {
      uploaderId = (await q(
        'SELECT user_id FROM organization_members WHERE org_id = $1 AND user_id = $2::uuid LIMIT 1',
        [job.org_id, legacy]
      )).rows[0]?.user_id;
    }
  }
  if (!uploaderId) throw new OwnerNotResolvable();
  return insertMedia(q, job, result, uploaderId);
}

async function insertMedia(q: Query, job: Record<string, any>, result: Record<string, any>, uploaderId: string): Promise<string> {
  const storageDriver = result.storage_driver === 'cloudflare_r2' ? 'cloudflare_r2' : 'vps_local_disk';
  const storageKey = result.storage_key as string; // validated by checkOutput
  const isPublic = storageKey.startsWith('public/');
  const media = await q(
    `INSERT INTO media_files (org_id, uploaded_by, file_name, file_size, mime_type, storage_driver, storage_key, is_public)
     VALUES ($1, $2, $3, $4, 'application/pdf', $5, $6, $7) RETURNING id`,
    [job.org_id, uploaderId, result.file_name, Number(result.file_size) || 0, storageDriver, storageKey, isPublic]
  );
  const id = media.rows[0]?.id;
  if (!id) throw new Error('Media registration returned no row');
  result.file_id = id;
  result.download_url = isPublic ? `/api/v1/storage/public/${id}` : `/api/v1/storage/files/${id}`;
  return id;
}

/**
 * All writes commit together. Order: lock, fence (wrong or stale token rejects, even
 * for COMPLETED), then COMPLETED is terminal: the same callback again returns the
 * stored row, a different checksum is rejected. FAILED may become COMPLETED only
 * with the valid token (the reconciler clears it, so a late success after the
 * sweep is rejected).
 *
 * Report units: every write of FAILED (worker failure and the OWNER_NOT_RESOLVABLE
 * downgrade) returns the job's unit in the SAME transaction (returnReportUnit,
 * once, guarded by entitlement_returned_at). A valid token can still turn a
 * FAILED job into COMPLETED; if its unit was already returned, the unit is taken
 * again from the same payment first. If that payment is refunded or has no unit
 * left, the callback is rejected (409 ENTITLEMENT_RETURNED), the transaction rolls
 * back and the job stays FAILED, so a returned unit can never buy a free PDF.
 * COMPLETED never returns a unit.
 */
export async function finalizeWorkerCallback(transaction: CallbackTransaction, input: CallbackInput) {
  return transaction(async q => {
    const job = (await q('SELECT * FROM system_jobs WHERE id = $1 FOR UPDATE', [input.jobId])).rows[0];
    if (!job) return null;
    assertFence(job, input.claimToken, input.attempt);
    const result = { ...input.result };
    if (job.status === 'COMPLETED') {
      if (input.status === 'COMPLETED' && job.output_sha256 && result.sha256 !== job.output_sha256) {
        throw new CallbackRejected(409, 'CHECKSUM_MISMATCH', 'Job already completed with a different output');
      }
      return job;
    }
    if (job.status === 'FAILED' && input.status === 'FAILED') return job;
    // A late failure cannot erase a success. A success with the valid token may replace FAILED.
    let output: { sha256: string; size: number } | null = null;
    // Also for an existing file id: its key and checksum must match this job and attempt.
    if (input.status === 'COMPLETED' && (input.outputFileId || result.file_name)) output = checkOutput(job, result);
    let outputFileId: string | null = null;
    let status = input.status;
    let errorMessage = input.errorMessage;
    if (input.status === 'COMPLETED') {
      if (input.outputFileId) {
        // The file must be in the job's org, uploaded by the job's owner AND stored under the
        // key checkOutput just validated; an org match alone would let a worker (or a forged
        // id) attach another member's file to this job.
        const owner = job.payload?.ownerUserId;
        const existing = typeof owner === 'string' && UUID.test(owner)
          ? await q('SELECT id FROM media_files WHERE id = $1 AND org_id = $2 AND uploaded_by = $3::uuid AND storage_key = $4',
              [input.outputFileId, job.org_id, owner, result.storage_key])
          : { rows: [] as Record<string, any>[] };
        if (!existing.rows[0]) throw new Error('Worker output file not found in job organization for this owner');
        outputFileId = existing.rows[0].id;
      } else if (result.file_name) {
        try {
          outputFileId = await registerGeneratedFile(q, job, result);
        } catch (err) {
          if (!(err instanceof OwnerNotResolvable)) throw err;
          // No media row is written; the job fails visibly instead of guessing an owner.
          status = 'FAILED';
          if (isAstrology(job)) {
            errorMessage = 'OWNER_NOT_RESOLVABLE';
            delete result.file_name;
          } else {
            errorMessage = 'Output owner not resolvable';
          }
        }
      }
    }
    if (status === 'COMPLETED' && job.status === 'FAILED' && job.entitlement_returned_at) {
      if (!(await reconsumeReportUnit(q, job as { id: string; entitlement_source: unknown; entitlement_order_id: unknown }))) {
        throw new CallbackRejected(409, 'ENTITLEMENT_RETURNED', 'The unit of this failed job was returned and is no longer available');
      }
    }
    const updated = await q(
      `UPDATE system_jobs SET status = $1, result = $2, output_file_id = $3, error_message = $4,
         output_sha256 = $6, output_size = $7, lease_expires_at = NULL,
         updated_at = CURRENT_TIMESTAMP WHERE id = $5 RETURNING *`,
      [status, JSON.stringify(result), outputFileId, errorMessage, input.jobId,
        status === 'COMPLETED' ? output?.sha256 ?? null : null, status === 'COMPLETED' ? output?.size ?? null : null]
    );
    if (!updated.rows[0]) throw new Error('Locked job disappeared during completion');
    if (status === 'FAILED') await returnReportUnit(q, input.jobId);
    return updated.rows[0];
  });
}
