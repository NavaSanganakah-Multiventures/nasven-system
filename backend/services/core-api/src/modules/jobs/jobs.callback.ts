/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Worker-callback media registration (extracted from jobs.controller.ts,
 * Rule 12). Registers a worker-generated file in the media vault.
 *
 * Visibility rule (audit 2026-12-13): never trust a worker-supplied
 * `is_public` flag — derive it server-side from the storage-key zone and
 * default to the private zone when no key is supplied.
 */

import { db } from '../../core/db/pool';

export async function registerGeneratedFile(jobId: string, result: any): Promise<string | null> {
  const jobRes = await db.query('SELECT org_id, job_type, payload FROM system_jobs WHERE id = $1', [jobId]);
  const jobOrgId = jobRes.rows[0]?.org_id || '00000000-0000-0000-0000-000000000001';
  const jobPayload = jobRes.rows[0]?.payload || {};

  let uploaderId = jobPayload.userId || jobPayload.ownerUserId || jobPayload.uploadedBy;
  if (!uploaderId) {
    const memberRes = await db.query(
      'SELECT user_id FROM organization_members WHERE org_id = $1 LIMIT 1',
      [jobOrgId]
    );
    uploaderId = memberRes.rows[0]?.user_id;
  }
  if (!uploaderId) {
    const userRes = await db.query('SELECT id FROM users LIMIT 1');
    uploaderId = userRes.rows[0]?.id;
  }
  if (!uploaderId) return null;

  const storageDriver =
    result.storage_driver === 'cloudflare_r2' ? 'cloudflare_r2' : 'vps_local_disk';
  const storageKey =
    typeof result.storage_key === 'string' && result.storage_key.trim().length > 0
      ? result.storage_key
      : `private/invoices/${result.file_name}`;
  const isPublic = storageKey.startsWith('public/');
  const mediaInsert = await db.query(
    `INSERT INTO media_files (org_id, uploaded_by, file_name, file_size, mime_type, storage_driver, storage_key, is_public)
     VALUES ($1, $2, $3, $4, 'application/pdf', $5, $6, $7)
     RETURNING id`,
    [
      jobOrgId,
      uploaderId,
      result.file_name,
      Number(result.file_size) || 0,
      storageDriver,
      storageKey,
      isPublic,
    ]
  );
  if (mediaInsert.rows.length === 0) return null;

  const outputFileId = mediaInsert.rows[0].id;
  result.file_id = outputFileId;
  result.download_url = isPublic
    ? `/api/v1/storage/public/${outputFileId}`
    : `/api/v1/storage/files/${outputFileId}`;
  return outputFileId;
}
