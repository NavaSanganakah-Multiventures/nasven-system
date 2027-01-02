/**
 * Fencing and output checks for worker callbacks (pure functions, no I/O).
 *
 * A callback is accepted only while its claim token and attempt equal the values
 * stored on the locked job row. The reconciler clears the token and a new claim
 * replaces it, so a late or duplicate worker can never change the job.
 * Output: the storage key must be the one this job and attempt would produce
 * (job-bound, private zone unless the server marked the report public) and the
 * worker must report the SHA-256 of the bytes it uploaded.
 */
import { CryptoEngine } from '../../core/security/crypto';

export class CallbackRejected extends Error {
  constructor(public status: 400 | 409, public code: string, message: string) {
    super(message);
  }
}

const SHA256 = /^[0-9a-f]{64}$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;

/** Mirrors heavy-worker _safe_token, so the key a worker builds can be rebuilt here. */
export const safeToken = (raw: unknown): string =>
  (String(raw ?? '').trim().replace(/[^A-Za-z0-9_-]/g, '_') || 'job').slice(0, 64);

export function assertFence(job: Record<string, any>, claimToken: unknown, attempt: unknown): void {
  const stored = job.claim_token;
  const ok = typeof stored === 'string' && stored.length > 0
    && typeof claimToken === 'string' && CryptoEngine.safeSecretEqual(claimToken, stored)
    && Number.isInteger(attempt) && attempt === Number(job.attempt);
  if (!ok) throw new CallbackRejected(409, 'STALE_CLAIM', 'Claim token or attempt does not match the current claim');
}

/** True when `key` is exactly what the worker builds for this job and attempt. */
export function isExpectedStorageKey(job: Record<string, any>, key: unknown): boolean {
  if (typeof key !== 'string') return false;
  const id = safeToken(job.id);
  const tail = `_a${Number(job.attempt)}.pdf`;
  if (typeof job.job_type === 'string' && job.job_type.startsWith('ASTROLOGY_')) {
    const zone = job.payload?.isPublicReport === true ? 'public' : 'private';
    return key === `${zone}/astrology_reports/horoscope_${id}${tail}`;
  }
  if (job.job_type === 'PDF_INVOICE' || job.job_type === 'PDF_REPORT') {
    const prefix = 'private/invoices/invoice_';
    const suffix = `_${id}${tail}`;
    return key.startsWith(prefix) && key.endsWith(suffix)
      && SAFE_SEGMENT.test(key.slice(prefix.length, key.length - suffix.length));
  }
  return false;
}

/** Validates the reported output of a generated file and returns what is recorded. */
export function checkOutput(job: Record<string, any>, result: Record<string, any>): { sha256: string; size: number } {
  const key = result.storage_key;
  if (!isExpectedStorageKey(job, key)) {
    throw new CallbackRejected(400, 'STORAGE_KEY_REJECTED', 'storage_key does not match this job and attempt');
  }
  if (result.file_name !== (key as string).split('/').pop()) {
    throw new CallbackRejected(400, 'FILE_NAME_MISMATCH', 'file_name does not match storage_key');
  }
  const sha256 = typeof result.sha256 === 'string' ? result.sha256.toLowerCase() : '';
  if (!SHA256.test(sha256)) throw new CallbackRejected(400, 'CHECKSUM_REQUIRED', 'sha256 of the output is required');
  const size = Number(result.file_size);
  if (!Number.isSafeInteger(size) || size <= 0) throw new CallbackRejected(400, 'SIZE_REQUIRED', 'file_size must be a positive integer');
  return { sha256, size };
}
