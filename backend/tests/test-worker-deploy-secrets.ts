/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security Unit Tests: Worker Deploy Config & Encrypted Secret Sync
 * Verifies:
 * 1. prepareWorkerDeployConfig strips `limits` & `queues` cleanly.
 * 2. prepareWorkerDeployConfig NEVER writes secrets from process.env into `vars`
 *    and NEVER generates random fallback JWT keys when env vars are unset.
 * 3. sanitizeWorkerConfig rejects any protected secret hardcoded in wrangler `vars`.
 * 4. syncWorkerSecrets skips empty env secrets, fails on short/weak secrets, and
 *    passes valid secrets exclusively via executor stdin payload.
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
          "JWT_ACCESS_SECRET": ""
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

    const captured: Array<{ key: string; value: string }> = [];
    const syncRes = syncWorkerSecrets({
      keys: ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'INTERNAL_WORKER_SECRET'],
      env: {
        JWT_ACCESS_SECRET: 'valid-secret-value-at-least-16-chars',
        JWT_REFRESH_SECRET: '',
      },
      executor: (key, value) => {
        captured.push({ key, value });
        return { ok: true };
      },
    });
    assert(syncRes.pushed.length === 1 && syncRes.pushed[0] === 'JWT_ACCESS_SECRET', 'pushes only populated secret');
    assert(syncRes.skipped.length === 2, 'skips unset secrets cleanly without generating random keys');
    assert(captured[0]?.value === 'valid-secret-value-at-least-16-chars', 'passes exact secret to executor');

    let threwOnWeakSecret = false;
    try {
      syncWorkerSecrets({
        keys: ['JWT_ACCESS_SECRET'],
        env: { JWT_ACCESS_SECRET: 'too-short' },
        executor: () => ({ ok: true }),
      });
    } catch {
      threwOnWeakSecret = true;
    }
    assert(threwOnWeakSecret, 'rejects short/weak secret instead of uploading or regenerating');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(`\nTOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}\n`);
  process.exit(failed > 0 ? 1 : 0);
}

run();
