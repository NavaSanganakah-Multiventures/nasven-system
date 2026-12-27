/**
 * Regression tests for the public astrology Drik data-pack routes, path-safety,
 * and SHA-256 verification before serving strong-ETag immutable bytes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createDataPackRouter,
  isSafePackFilename,
  loadLocalManifest,
  readVerifiedPackFile,
} from '../services/core-api/src/modules/astrology/data-pack.routes';

async function main(): Promise<void> {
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

  // Allowlist enforcement, verified SHA-256 serving, and corrupt-byte rejection.
  const packDir = mkdtempSync(join(tmpdir(), 'nasven-datapack-ok-'));
  try {
    const validText = '{"ok":true}\n';
    const validSha = createHash('sha256').update(validText).digest('hex');
    writeFileSync(join(packDir, 'core_drik.json'), validText, 'utf8');
    writeFileSync(join(packDir, 'tampered.json'), '{"bad":true}\n', 'utf8');
    writeFileSync(join(packDir, 'secret.json'), '{"nope":true}\n', 'utf8');
    const manifest = {
      schema_version: 1,
      repository: 'NavaSanganakah-Multiventures/nasven-astrology',
      pack_version: '1.0.0+test',
      tradition: 'drik',
      files: [
        { path: 'core_drik.json', bytes: Buffer.byteLength(validText), sha256: validSha },
        { path: 'tampered.json', bytes: Buffer.byteLength(validText), sha256: validSha },
      ],
    };
    writeFileSync(join(packDir, 'manifest.json'), JSON.stringify(manifest), 'utf8');

    assert.equal(readVerifiedPackFile(manifest, 'core_drik.json', packDir).status, 'ok');
    assert.equal(readVerifiedPackFile(manifest, 'tampered.json', packDir).status, 'corrupt');
    assert.equal(readVerifiedPackFile(manifest, 'secret.json', packDir).status, 'missing');
    assert.equal(readVerifiedPackFile(manifest, '../secret.json', packDir).status, 'missing');

    const app = createDataPackRouter(packDir);
    const mRes = await app.request('/manifest');
    assert.equal(mRes.status, 200);
    assert.equal(mRes.headers.get('etag'), '"1.0.0+test"');

    const fRes = await app.request('/files/core_drik.json');
    assert.equal(fRes.status, 200);
    assert.equal(await fRes.text(), validText);
    assert.equal(fRes.headers.get('etag'), `"${validSha}"`);

    const corruptRes = await app.request('/files/tampered.json');
    assert.equal(corruptRes.status, 503);
    const corruptBody = (await corruptRes.json()) as { error: { code: string } };
    assert.equal(corruptBody.error.code, 'DATA_PACK_CORRUPT');

    const blockedRes = await app.request('/files/secret.json');
    assert.equal(blockedRes.status, 404);

    const badRes = await app.request('/files/..%2Fsecret.json');
    assert.equal(badRes.status, 400);
  } finally {
    rmSync(packDir, { recursive: true, force: true });
  }

  console.log('Astrology data-pack guard suite: ALL PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
