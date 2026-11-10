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
   * Resolves a storage key to an absolute path INSIDE the requested zone.
   * Security review M2: the old guard only stripped leading "../", so a
   * `..` in the middle of the key normalised straight into the private vault.
   * Any separator or traversal segment is now rejected outright and the
   * resolved path must still live under the zone root.
   */
  private resolveKey(storageKey: string, zone: 'public' | 'private' | 'any'): string {
    const key = (storageKey || '').trim();
    if (!key) throw new Error('Invalid storage key');
    if (key.includes('..') || key.includes('\\') || key.includes('\0')) {
      throw new Error('Invalid storage key');
    }
    if (path.isAbsolute(key)) throw new Error('Invalid storage key');

    const zoneRoot = zone === 'any' ? this.vaultPath : path.join(this.vaultPath, zone);
    const fullPath = path.resolve(zoneRoot, key);
    const relative = path.relative(zoneRoot, fullPath);

    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error('Invalid storage key');
    }

    return fullPath;
  }

  /**
   * Retrieves a file buffer by its storageKey from VPS disk vault.
   */
  public async getFile(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveKey(storageKey, 'any');

    if (!fs.existsSync(fullPath)) {
      throw new Error(`File not found in VPS local vault: ${storageKey}`);
    }

    return fs.promises.readFile(fullPath);
  }

  /**
   * Retrieves a file that MUST live in the public zone (anonymous endpoints).
   */
  public async getPublicFile(storageKey: string): Promise<Buffer> {
    const fullPath = this.resolveKey(storageKey, 'public');
    if (!fs.existsSync(fullPath)) {
      throw new Error('File not found in public storage zone');
    }
    return fs.promises.readFile(fullPath);
  }

  /**
   * Deletes a file from VPS disk vault.
   */
  public async deleteFile(storageKey: string): Promise<boolean> {
    const fullPath = this.resolveKey(storageKey, 'any');

    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
      return true;
    }
    return false;
  }
}

export const storageAdapter = StorageAdapter.getInstance();
