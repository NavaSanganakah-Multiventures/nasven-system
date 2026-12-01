/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security Unit Tests: Worker Deploy Config & Encrypted Secret Sync
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  prepareWorkerDeployConfig,
  sanitizeWorkerConfig,
  PROTECTED_WORKER_SECRET_KEYS,
} from '../scripts/ci/prepare-worker-deploy';
import { syncWorkerSecrets } from '../scripts/ci/sync-worker-secrets';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${label}`);
    passed++;
  } else {
    console.error(`[FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

function run() {
  console.log('\n===== RUNNING WORKER DEPLOY & SECRET BINDING TEST SUITE =====\n');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nasven-worker-deploy-'));

  try {
    const srcPath = path.join(tmpDir, 'wrangler.jsonc');
    const outPath = path.join(tmpDir, 'wrangler.deploy.json');

    fs.writeFileSync(
      srcPath,
      `{
        // Comment preserved safely
        "name": "nasven-core-api",
        "limits": { "cpu_ms": 50 },
        "queues": { "producers": [] },
        "vars": {
          "NODE_ENV": "production",
          "RUNTIME": "workers",
          "SMTP_HOST": "smtp.zeptomail.in"
        }
      }`,
      'utf8'
    );

    const prevJwt = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = 'ci-secret-that-must-not-enter-vars-123456';
    try {
      prepareWorkerDeployConfig({ configPath: srcPath, targetPath: outPath });
    } finally {
      if (prevJwt === undefined) delete process.env.JWT_ACCESS_SECRET;
      else process.env.JWT_ACCESS_SECRET = prevJwt;
    }

    const generated = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert(generated.limits === undefined, 'limits removed for Free-plan compatibility');
    assert(generated.queues === undefined, 'queues removed per zero-queue #271 policy');
    assert(generated.vars?.NODE_ENV === 'production', 'non-secret vars preserved');
    for (const secretKey of PROTECTED_WORKER_SECRET_KEYS) {
      assert(!(secretKey in (generated.vars || {})), `secret key "${secretKey}" absent from generated vars`);
    }

    let threwOnEmptySecretKey = false;
    try {
      sanitizeWorkerConfig({ name: 'nasven-core-api', vars: { JWT_ACCESS_SECRET: '' } });
    } catch {
      threwOnEmptySecretKey = true;
    }
    assert(threwOnEmptySecretKey, 'rejects even empty protected secret key in wrangler vars');

    let threwOnHardcodedSecret = false;
    try {
      sanitizeWorkerConfig({
        name: 'nasven-core-api',
        vars: { INTERNAL_WORKER_SECRET: 'hardcoded-secret-should-fail-loudly' },
      });
    } catch {
      threwOnHardcodedSecret = true;
    }
    assert(threwOnHardcodedSecret, 'throws security error if secret value appears in wrangler vars');

    const captured: Array<{ key: string; value: string; timeoutMs: number }> = [];
    const syncRes = syncWorkerSecrets({
      keys: ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'SMTP_USER'],
      env: {
        JWT_ACCESS_SECRET: 'valid-secret-value-at-least-16-chars',
        JWT_REFRESH_SECRET: '',
        SMTP_USER: 'emailapikey',
      },
      executor: (key, value, _w, _c, timeoutMs) => {
        captured.push({ key, value, timeoutMs });
        return { ok: true };
      },
    });
    assert(syncRes.pushed.length === 2, 'pushes JWT_ACCESS_SECRET and short valid SMTP_USER=emailapikey');
    assert(syncRes.skipped.length === 1 && syncRes.skipped[0] === 'JWT_REFRESH_SECRET', 'skips unset secret without random key');
    assert(captured[0]?.timeoutMs === 120_000, 'default 120s timeout passed to executor');

    let threwOnWeakSecret = false;
    try {
      syncWorkerSecrets({
        keys: ['PORTAL_ENCRYPTION_KEY'],
        env: { PORTAL_ENCRYPTION_KEY: 'too-short-for-32-byte-aes-key' },
        executor: () => ({ ok: true }),
      });
    } catch {
      threwOnWeakSecret = true;
    }
    assert(threwOnWeakSecret, 'enforces per-key 32-char minimum for PORTAL_ENCRYPTION_KEY');

    let redactedErrorMsg = '';
    try {
      syncWorkerSecrets({
        keys: ['JWT_ACCESS_SECRET'],
        env: { JWT_ACCESS_SECRET: 'super-secret-value-123456' },
        executor: () => ({ ok: false, error: 'wrangler timeout: timed out' }),
      });
    } catch (e: unknown) {
      redactedErrorMsg = e instanceof Error ? e.message : String(e);
    }
    assert(redactedErrorMsg.includes('timed out'), 'propagates detailed executor/timeout error message');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\nTOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run();
