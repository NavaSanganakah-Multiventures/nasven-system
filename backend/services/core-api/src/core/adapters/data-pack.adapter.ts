/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Rule 18 Adapter: local canonical astrology data-pack reader & SHA-256 verifier.
 *
 * Isolates node:fs and node:crypto inside core/adapters/ so module routes stay
 * runtime-pure. Always verifies byte length and SHA-256 before returning bytes
 * for strong-ETag immutable responses.
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

export interface DataPackFileEntry {
  path: string;
  bytes: number;
  sha256: string;
}

export interface DataPackManifest {
  schema_version: number;
  repository: string;
  ref?: string;
  pack_version: string;
  tradition: string;
  files: DataPackFileEntry[];
}

export type VerifiedPackRead =
  | { status: 'ok'; entry: DataPackFileEntry; data: Buffer }
  | { status: 'missing' }
  | { status: 'corrupt' };

export const DEFAULT_DATA_PACK_DIR = resolve(process.cwd(), 'shared/astrology-data/drik');

export function isSafePackFilename(name: string): boolean {
  if (!name || name.includes('/') || name.includes('\\') || name.includes('\0')) return false;
  if (name === '.' || name === '..' || name.includes('..')) return false;
  return /^[A-Za-z0-9._-]+$/.test(name);
}

export function loadLocalManifest(packDir: string = DEFAULT_DATA_PACK_DIR): DataPackManifest | null {
  const manifestPath = join(packDir, 'manifest.json');
  if (!existsSync(manifestPath)) return null;
  try {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as DataPackManifest;
    if (!parsed || !Array.isArray(parsed.files) || typeof parsed.pack_version !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function readVerifiedPackFile(
  manifest: DataPackManifest,
  filename: string,
  packDir: string = DEFAULT_DATA_PACK_DIR
): VerifiedPackRead {
  if (!isSafePackFilename(filename)) return { status: 'missing' };
  const entry = manifest.files.find((f) => f.path === filename);
  if (!entry) return { status: 'missing' };
  const base = resolve(packDir);
  const abs = resolve(base, entry.path);
  if (!abs.startsWith(base + sep) || !existsSync(abs)) {
    return { status: 'missing' };
  }
  const data = readFileSync(abs);
  const digest = createHash('sha256').update(data).digest('hex');
  if (data.length !== entry.bytes || digest !== entry.sha256) {
    return { status: 'corrupt' };
  }
  return { status: 'ok', entry, data };
}
