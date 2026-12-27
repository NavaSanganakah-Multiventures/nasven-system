/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public read-only routes serving the synced canonical Drik data pack
 * from NavaSanganakah-Multiventures/nasven-astrology.
 *
 * Mounted at /api/v1/public/astrology/data-pack
 * Rule 12 (< 250 lines) & Rule 18 (runtime-pure; fs/crypto in core/adapters/).
 */

import { Hono } from 'hono';
import {
  DEFAULT_DATA_PACK_DIR,
  isSafePackFilename,
  loadLocalManifest,
  readVerifiedPackFile,
} from '../../core/adapters/data-pack.adapter';

export { isSafePackFilename, loadLocalManifest, readVerifiedPackFile };

function contentTypeFor(filename: string): string {
  if (filename.endsWith('.json')) return 'application/json; charset=utf-8';
  if (filename.endsWith('.tsv')) return 'text/tab-separated-values; charset=utf-8';
  return 'application/octet-stream';
}

export function createDataPackRouter(packDir: string = DEFAULT_DATA_PACK_DIR): Hono {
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
    const result = readVerifiedPackFile(manifest, filename, packDir);
    if (result.status === 'missing') {
      return c.json(
        {
          success: false,
          error: { code: 'FILE_NOT_FOUND', message: 'Requested data pack file not found.' },
        },
        404
      );
    }
    if (result.status === 'corrupt') {
      return c.json(
        {
          success: false,
          error: {
            code: 'DATA_PACK_CORRUPT',
            message: 'Data pack checksum mismatch; refusing to serve mismatched bytes.',
          },
        },
        503
      );
    }
    return c.body(new Uint8Array(result.data), 200, {
      'Content-Type': contentTypeFor(result.entry.path),
      'Content-Length': String(result.data.length),
      ETag: `"${result.entry.sha256}"`,
      'Cache-Control': 'public, max-age=86400, immutable',
    });
  });

  return router;
}

export const dataPackRouter = createDataPackRouter();
