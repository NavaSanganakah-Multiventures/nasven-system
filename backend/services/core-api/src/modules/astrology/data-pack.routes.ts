/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public read-only routes serving the synced canonical Drik data pack
 * from NavaSanganakah-Multiventures/nasven-astrology.
 *
 * Mounted at /api/v1/public/astrology/data-pack
 * Rule 12 compliant (< 250 lines).
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { Hono } from 'hono';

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

const DEFAULT_PACK_DIR = resolve(process.cwd(), 'shared/astrology-data/drik');

export function isSafePackFilename(name: string): boolean {
  if (!name || name.includes('/') || name.includes('\\') || name.includes('\0')) return false;
  if (name === '.' || name === '..' || name.includes('..')) return false;
  return /^[A-Za-z0-9._-]+$/.test(name);
}

export function loadLocalManifest(packDir: string = DEFAULT_PACK_DIR): DataPackManifest | null {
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

export function resolvePackFile(
  manifest: DataPackManifest,
  filename: string,
  packDir: string = DEFAULT_PACK_DIR
): { entry: DataPackFileEntry; absolutePath: string } | null {
  if (!isSafePackFilename(filename)) return null;
  const entry = manifest.files.find((f) => f.path === filename);
  if (!entry) return null;
  const base = resolve(packDir);
  const abs = resolve(base, entry.path);
  if (!abs.startsWith(base + sep)) return null;
  if (!existsSync(abs)) return null;
  return { entry, absolutePath: abs };
}

function contentTypeFor(filename: string): string {
  if (filename.endsWith('.json')) return 'application/json; charset=utf-8';
  if (filename.endsWith('.tsv')) return 'text/tab-separated-values; charset=utf-8';
  return 'application/octet-stream';
}

export function createDataPackRouter(packDir: string = DEFAULT_PACK_DIR): Hono {
  const router = new Hono();

  router.get('/manifest', (c) => {
    const manifest = loadLocalManifest(packDir);
    if (!manifest) {
      return c.json(
        {
          success: false,
          error: {
            code: 'DATA_PACK_UNAVAILABLE',
            message: 'Canonical astrology data pack has not been synced yet.',
          },
        },
        503
      );
    }
    return c.json(
      { success: true, data: manifest },
      200,
      {
        ETag: `"${manifest.pack_version}"`,
        'Cache-Control': 'public, max-age=300',
      }
    );
  });

  router.get('/files/:filename', (c) => {
    const filename = c.req.param('filename');
    if (!isSafePackFilename(filename)) {
      return c.json(
        {
          success: false,
          error: { code: 'INVALID_FILENAME', message: 'Invalid data pack filename.' },
        },
        400
      );
    }
    const manifest = loadLocalManifest(packDir);
    if (!manifest) {
      return c.json(
        {
          success: false,
          error: {
            code: 'DATA_PACK_UNAVAILABLE',
            message: 'Canonical astrology data pack has not been synced yet.',
          },
        },
        503
      );
    }
    const resolved = resolvePackFile(manifest, filename, packDir);
    if (!resolved) {
      return c.json(
        {
          success: false,
          error: { code: 'FILE_NOT_FOUND', message: 'Requested data pack file not found.' },
        },
        404
      );
    }
    const data = readFileSync(resolved.absolutePath);
    return c.body(data, 200, {
      'Content-Type': contentTypeFor(resolved.entry.path),
      'Content-Length': String(data.length),
      ETag: `"${resolved.entry.sha256}"`,
      'Cache-Control': 'public, max-age=86400, immutable',
    });
  });

  return router;
}

export const dataPackRouter = createDataPackRouter();
