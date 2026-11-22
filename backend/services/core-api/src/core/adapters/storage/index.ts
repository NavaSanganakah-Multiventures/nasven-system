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
}

let adapter: StorageAdapterContract | null = null;

/** The single place the storage driver is chosen (Rule 18 §5.3). */
export function getStorageAdapter(): StorageAdapterContract {
  if (!adapter) {
    adapter = env.RUNTIME === 'workers' ? new WorkersStorageAdapter() : new NodeStorageAdapter();
  }
  return adapter;
}

/** Test seam. */
export function setStorageAdapter(next: StorageAdapterContract | null): void {
  adapter = next;
}
