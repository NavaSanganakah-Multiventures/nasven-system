/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * 100% In-Built Local VPS Storage Adapter
 * Zero Third-Party Storage Lock-In | Self-Contained VPS Media Engine
 * Dual-Zone Security Architecture: Public Media vs Auth-Restricted Private Vault
 */

import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env';

export interface StorageUploadResult {
  storageKey: string;
  driver: 'vps_local_disk';
  sizeBytes: number;
  isPublic: boolean;
}

export class StorageAdapter {
  private static instance: StorageAdapter;
  private readonly vaultPath: string;

  private constructor() {
    this.vaultPath = path.resolve(env.STORAGE_VAULT_PATH);
    this.ensureDirectories();
  }

  public static getInstance(): StorageAdapter {
    if (!StorageAdapter.instance) {
      StorageAdapter.instance = new StorageAdapter();
    }
    return StorageAdapter.instance;
  }

  private ensureDirectories(): void {
    try {
      const publicPath = path.join(this.vaultPath, 'public');
      const privatePath = path.join(this.vaultPath, 'private');
      if (!fs.existsSync(publicPath)) fs.mkdirSync(publicPath, { recursive: true });
      if (!fs.existsSync(privatePath)) fs.mkdirSync(privatePath, { recursive: true });
    } catch (err) {
      console.warn('[STORAGE-ADAPTER] Local vault dir init notice:', err);
    }
  }

  /**
   * Saves a file to either public or private zone of the VPS disk vault.
   */
  public async saveFile(
    fileBuffer: Buffer,
    fileName: string,
    orgId: string,
    isPublic = false
  ): Promise<StorageUploadResult> {
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const zone = isPublic ? 'public' : 'private';
    const relativeKey = `${zone}/${orgId}/${Date.now()}_${sanitizedName}`;
    const fullPath = path.join(this.vaultPath, relativeKey);

    const dirName = path.dirname(fullPath);
    if (!fs.existsSync(dirName)) {
      fs.mkdirSync(dirName, { recursive: true });
    }

    await fs.promises.writeFile(fullPath, fileBuffer);

    return {
      storageKey: relativeKey,
      driver: 'vps_local_disk',
      sizeBytes: fileBuffer.length,
      isPublic,
    };
  }

  /**
   * Retrieves a file buffer by its storageKey from VPS disk vault.
   */
  public async getFile(storageKey: string): Promise<Buffer> {
    // Prevent path traversal attacks
    const normalizedKey = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(this.vaultPath, normalizedKey);

    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found in VPS local vault: ${storageKey}`);
    }

    return fs.promises.readFile(fullPath);
  }

  /**
   * Deletes a file from VPS disk vault.
   */
  public async deleteFile(storageKey: string): Promise<boolean> {
    const normalizedKey = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, '');
    const fullPath = path.join(this.vaultPath, normalizedKey);

    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
      return true;
    }
    return false;
  }
}

export const storageAdapter = StorageAdapter.getInstance();
