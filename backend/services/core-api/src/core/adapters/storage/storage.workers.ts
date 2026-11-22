/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage adapter — workers runtime (Rule 18 §2)
 *
 * `node:fs` on Workers is a virtual, per-request filesystem: a file written
 * during one request is gone before the next one starts. So the same key
 * layout is stored in R2 instead, behind the MEDIA_BUCKET binding.
 *
 * The public/private zone prefix is preserved, so `media_files.storage_key`
 * rows written by the VPS stay valid and vice versa.
 */

import { getMediaBucket } from '../../runtime/bindings';
import type { StorageAdapterContract, StorageUploadResult } from './index';

export class WorkersStorageAdapter implements StorageAdapterContract {
  private bucket() {
    const bucket = getMediaBucket();
    if (!bucket) {
      throw new Error(
        '[NASVEN-STORAGE] MEDIA_BUCKET binding is missing. Check the r2_buckets entry in ' +
          'infrastructure/cloudflare/wrangler.jsonc.'
      );
    }
    return bucket;
  }

  public async saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic = false
  ): Promise<StorageUploadResult> {
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const zone = isPublic ? 'public' : 'private';
    const storageKey = `${zone}/${orgId}/${Date.now()}_${sanitizedName}`;

    // Copy into a fresh Uint8Array: R2 rejects a view whose buffer is shared.
    const bytes = new Uint8Array(fileBuffer.byteLength);
    bytes.set(fileBuffer);

    await this.bucket().put(storageKey, bytes);

    return {
      storageKey,
      driver: 'cloudflare_r2',
      sizeBytes: fileBuffer.length,
      isPublic,
    };
  }

  public async getFile(storageKey: string): Promise<Buffer> {
    const object = await this.bucket().get(storageKey);
    if (!object) {
      throw new Error(`File not found in R2 bucket: ${storageKey}`);
    }
    return Buffer.from(await object.arrayBuffer());
  }

  public async deleteFile(storageKey: string): Promise<boolean> {
    await this.bucket().delete(storageKey);
    return true;
  }
}
