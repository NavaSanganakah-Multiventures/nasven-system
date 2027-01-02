/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage errors the HTTP layer maps to a specific status.
 */

/** Public zone requested but no public bucket is configured (fail-closed). */
export class PublicBucketNotConfiguredError extends Error {
  public readonly code = 'PUBLIC_BUCKET_NOT_CONFIGURED';
  constructor() {
    super(
      '[NASVEN-STORAGE] R2_PUBLIC_BUCKET is not configured; public objects are refused (fail-closed)'
    );
  }
}
