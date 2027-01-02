/**
 * Worker completion persistence. Lock the existing job before registering media.
 * A committed COMPLETED job is immutable on repeated or late callbacks.
 */
import type { DbQueryResult } from '../../core/adapters/db';

type Query = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;
export type CallbackTransaction = <T>(work: (q: Query) => Promise<T>) => Promise<T>;

interface CallbackInput {
  jobId: string;
  status: 'FAILED' | 'COMPLETED';
  result: Record<string, any>;
  outputFileId: string | null;
  errorMessage: unknown;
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
  const storageKey = typeof result.storage_key === 'string' && result.storage_key.trim().length > 0
    ? result.storage_key : `private/invoices/${result.file_name}`;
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

/** All writes commit together; retry after a lost acknowledgement returns the stored outcome. */
export async function finalizeWorkerCallback(transaction: CallbackTransaction, input: CallbackInput) {
  return transaction(async q => {
    const job = (await q('SELECT * FROM system_jobs WHERE id = $1 FOR UPDATE', [input.jobId])).rows[0];
    if (!job) return null;
    if (job.status === 'COMPLETED' || (job.status === 'FAILED' && input.status === 'FAILED')) return job;
    // A late success can reconcile an earlier dispatch failure. A late failure cannot erase a success.
    const result = { ...input.result };
    let outputFileId: string | null = null;
    let status = input.status;
    let errorMessage = input.errorMessage;
    if (input.status === 'COMPLETED') {
      if (input.outputFileId) {
        // The file must be in the job's org AND uploaded by the job's owner; an org match alone
        // would let a worker (or a forged id) attach another member's file to this job.
        const owner = job.payload?.ownerUserId;
        const existing = typeof owner === 'string' && UUID.test(owner)
          ? await q('SELECT id FROM media_files WHERE id = $1 AND org_id = $2 AND uploaded_by = $3::uuid',
              [input.outputFileId, job.org_id, owner])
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
    const updated = await q(
      `UPDATE system_jobs SET status = $1, result = $2, output_file_id = $3, error_message = $4,
         updated_at = CURRENT_TIMESTAMP WHERE id = $5 RETURNING *`,
      [status, JSON.stringify(result), outputFileId, errorMessage, input.jobId]
    );
    if (!updated.rows[0]) throw new Error('Locked job disappeared during completion');
    return updated.rows[0];
  });
}
