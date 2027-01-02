/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage adapter contract (Rule 18 §2)
 *
 * The interface is shaped by what the VPS can do: save, read and delete a file
 * inside a public or private zone, keyed by `<zone>/<orgId>/<timestamp>_<name>`.
 * Cloudflare Workers cannot keep files on disk (`node:fs` there is a virtual,
 * per-request filesystem), so the Workers implementation stores the same key
 * in R2 and nothing downstream changes.
 */

import { env } from '../../config/env';
import { NodeStorageAdapter } from './storage.node';
import { R2StorageAdapter } from './storage.r2';
import { WorkersStorageAdapter } from './storage.workers';

export interface StorageUploadResult {
  storageKey: string;
  driver: 'vps_local_disk' | 'cloudflare_r2';
  sizeBytes: number;
  isPublic: boolean;
}

export interface StorageAdapterContract {
  saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic?: boolean
  ): Promise<StorageUploadResult>;
  getFile(storageKey: string): Promise<Buffer>;
  deleteFile(storageKey: string): Promise<boolean>;
  /**
   * Optional direct public URL (CDN/R2). Returning null means the caller keeps
   * streaming the bytes through the API, which is what the local vault does.
   */
  getPublicUrl?(storageKey: string): string | null;
  /**
   * Optional short-lived presigned GET (R2 only, max 5 minutes). When present,
   * private reads are redirected to it and the API never proxies the bytes.
   */
  presignGet?(
    storageKey: string,
    options?: { contentDisposition?: string; contentType?: string; expiresSeconds?: number }
  ): { url: string; expiresAt: Date };
}

let adapter: StorageAdapterContract | null = null;

/** The single place the storage driver is chosen (Rule 18 §5.3). */
export function getStorageAdapter(): StorageAdapterContract {
  if (!adapter) {
    if (env.RUNTIME === 'workers') {
      adapter = new WorkersStorageAdapter();
    } else if (env.STORAGE_DRIVER === 'r2') {
      adapter = new R2StorageAdapter();
    } else {
      adapter = new NodeStorageAdapter();
    }
  }
  return adapter;
}

/** Test seam. */
export function setStorageAdapter(next: StorageAdapterContract | null): void {
  adapter = next;
}
