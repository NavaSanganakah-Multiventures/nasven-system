/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage facade — one API, two runtimes (Rule 18 §2)
 *
 * This file used to own the disk vault. It no longer imports `node:fs`: the
 * driver lives in core/adapters/storage/ and the runtime is chosen there from
 * `RUNTIME`. The five call sites in modules/storage keep calling
 * `storageAdapter.saveFile(...)` / `getFile(...)` / `deleteFile(...)`.
 *
 * Dual-Zone Security Architecture is preserved in both runtimes:
 *  - Public Zone (`public/...`)  — streamable without authentication.
 *  - Private Vault (`private/...`) — JWT + tenant `org_id` required (enforced
 *    by the controller, not here).
 */

import { getStorageAdapter } from './storage';
import type { StorageUploadResult } from './storage';

export type { StorageUploadResult };

export class StorageAdapter {
  public async saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic = false
  ): Promise<StorageUploadResult> {
    return getStorageAdapter().saveFile(fileBuffer, fileName, orgId, isPublic);
  }

  public async getFile(storageKey: string): Promise<Buffer> {
    return getStorageAdapter().getFile(storageKey);
  }

  public async deleteFile(storageKey: string): Promise<boolean> {
    return getStorageAdapter().deleteFile(storageKey);
  }

  /** Presigned private GET when the driver supports it (R2), otherwise null. */
  public presignGet(
    storageKey: string,
    options?: { contentDisposition?: string; contentType?: string; expiresSeconds?: number }
  ): { url: string; expiresAt: Date } | null {
    const driver = getStorageAdapter();
    return driver.presignGet ? driver.presignGet(storageKey, options) : null;
  }

  /** Direct public URL when the driver provides one (R2), otherwise null. */
  public getPublicUrl(storageKey: string): string | null {
    return getStorageAdapter().getPublicUrl?.(storageKey) ?? null;
  }
}

export const storageAdapter = new StorageAdapter();
