/**
 * Regression tests for the public astrology Drik data-pack routes & path-safety guards.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createDataPackRouter,
  isSafePackFilename,
  loadLocalManifest,
  resolvePackFile,
} from '../services/core-api/src/modules/astrology/data-pack.routes';

// Filename safety (reject traversal, separators, NUL bytes).
assert.equal(isSafePackFilename('core_drik.json'), true);
assert.equal(isSafePackFilename('cities.tsv'), true);
assert.equal(isSafePackFilename('../manifest.json'), false);
assert.equal(isSafePackFilename('a/b.json'), false);
assert.equal(isSafePackFilename('a\\b.json'), false);
assert.equal(isSafePackFilename('..'), false);
assert.equal(isSafePackFilename(''), false);

// Missing pack returns 503 DATA_PACK_UNAVAILABLE cleanly.
const emptyDir = mkdtempSync(join(tmpdir(), 'nasven-datapack-empty-'));
try {
  assert.equal(loadLocalManifest(emptyDir), null);
  const app = createDataPackRouter(emptyDir);
  const res = await app.request('/manifest');
  assert.equal(res.status, 503);
  const body = (await res.json()) as { success: boolean; error: { code: string } };
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'DATA_PACK_UNAVAILABLE');
} finally {
  rmSync(emptyDir, { recursive: true, force: true });
}

// Allowlist enforcement + real file serving.
const packDir = mkdtempSync(join(tmpdir(), 'nasven-datapack-ok-'));
try {
  writeFileSync(join(packDir, 'core_drik.json'), '{"ok":true}\n', 'utf8');
  writeFileSync(join(packDir, 'secret.json'), '{"nope":true}\n', 'utf8');
  const manifest = {
    schema_version: 1,
    repository: 'NavaSanganakah-Multiventures/nasven-astrology',
    pack_version: '1.0.0+test',
    tradition: 'drik',
    files: [{ path: 'core_drik.json', bytes: 12, sha256: 'abc123' }],
  };
  writeFileSync(join(packDir, 'manifest.json'), JSON.stringify(manifest), 'utf8');

  assert.ok(resolvePackFile(manifest, 'core_drik.json', packDir));
  assert.equal(resolvePackFile(manifest, 'secret.json', packDir), null, 'unlisted file must be blocked');
  assert.equal(resolvePackFile(manifest, '../secret.json', packDir), null, 'traversal must be blocked');

  const app = createDataPackRouter(packDir);
  const mRes = await app.request('/manifest');
  assert.equal(mRes.status, 200);
  assert.equal(mRes.headers.get('etag'), '"1.0.0+test"');

  const fRes = await app.request('/files/core_drik.json');
  assert.equal(fRes.status, 200);
  assert.equal(await fRes.text(), '{"ok":true}\n');
  assert.equal(fRes.headers.get('etag'), '"abc123"');

  const blockedRes = await app.request('/files/secret.json');
  assert.equal(blockedRes.status, 404);

  const badRes = await app.request('/files/..%2Fsecret.json');
  assert.equal(badRes.status, 400);
} finally {
  rmSync(packDir, { recursive: true, force: true });
}

console.log('Astrology data-pack guard suite: ALL PASSED');
