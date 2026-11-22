/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Storage adapter — node-vps runtime (Rule 18 §2)
 *
 * The dual-zone disk vault that ships today: `<vault>/public/...` is streamable
 * without auth, `<vault>/private/...` needs a valid JWT and tenant check. Path
 * traversal is stripped before any file is touched.
 */

import fs from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env';
import type { StorageAdapterContract, StorageUploadResult } from './index';

export class NodeStorageAdapter implements StorageAdapterContract {
  private readonly vaultPath: string;
  private ready = false;

  constructor() {
    this.vaultPath = path.resolve(env.STORAGE_VAULT_PATH);
  }

  private ensureDirectories(): void {
    if (this.ready) return;
    try {
      const publicPath = path.join(this.vaultPath, 'public');
      const privatePath = path.join(this.vaultPath, 'private');
      if (!fs.existsSync(publicPath)) fs.mkdirSync(publicPath, { recursive: true });
      if (!fs.existsSync(privatePath)) fs.mkdirSync(privatePath, { recursive: true });
      this.ready = true;
    } catch (err) {
      console.warn('[STORAGE-ADAPTER] Local vault dir init notice:', err);
    }
  }

  private resolveKey(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    return path.join(this.vaultPath, normalized);
  }

  public async saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic = false
  ): Promise<StorageUploadResult> {
    this.ensureDirectories();

    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const zone = isPublic ? 'public' : 'private';
    const relativeKey = `${zone}/${orgId}/${Date.now()}_${sanitizedName}`;
    const fullPath = path.join(this.vaultPath, relativeKey);

    const dirName = path.dirname(fullPath);
    if (!fs.existsSync(dirName)) fs.mkdirSync(dirName, { recursive: true });

    await fs.promises.writeFile(fullPath, fileBuffer);

    return {
      storageKey: relativeKey,
      driver: 'vps_local_disk',
      sizeBytes: fileBuffer.length,
      isPublic,
    };
  }

  public async getFile(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveKey(storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found in VPS local vault: ${storageKey}`);
    }
    return fs.promises.readFile(fullPath);
  }

  public async deleteFile(storageKey: string): Promise<boolean> {
    const fullPath = this.resolveKey(storageKey);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
      return true;
    }
    return false;
  }
}
