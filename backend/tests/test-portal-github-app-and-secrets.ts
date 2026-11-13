/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Automated Test: Client Portal GitHub App & Libsodium Actions Secrets (Rule 16)
 * Usage: npx tsx backend/tests/test-portal-github-app-and-secrets.ts
 */

import fs from 'node:fs';
import path from 'node:path';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const sodium = require('tweetsodium');
import { PortalGithubService } from '../services/core-api/src/modules/portal/portal.github.service';
import { PortalGithubReposService } from '../services/core-api/src/modules/portal/portal.github.repos.service';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.log(`[FAIL] ${testName}${detail ? ` — ${detail}` : ''}`);
    failed++;
  }
}

async function runSuite() {
  console.log('--- Client Portal GitHub App & Secrets Suite ---');

  // 1. GitHub App 1-Click Installation URL
  const testOrgId = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';
  const installUrlWithOrg = PortalGithubService.getAppInstallUrl(testOrgId);
  assert(
    installUrlWithOrg.includes('https://github.com/apps/'),
    'GitHub App install URL has base github apps prefix'
  );
  assert(
    installUrlWithOrg.includes(`state=${encodeURIComponent(testOrgId)}`),
    'GitHub App install URL preserves client orgId in state param for 1-click callback'
  );

  const installUrlPlain = PortalGithubService.getAppInstallUrl();
  assert(
    !installUrlPlain.includes('state='),
    'Plain GitHub App install URL does not attach empty state'
  );

  // 2. Libsodium Sealed Box (crypto_box_seal) Encryption for GitHub Actions Secrets
  const secretValue = 'POSTGRES_PROD_SUPER_SECRET_KEY_987654321';
  // A standard 32-byte X25519 public key (base64 encoded as returned by GitHub API)
  const dummyPublicKeyBytes = Buffer.alloc(32, 7); // 32 bytes
  const dummyPublicKeyBase64 = dummyPublicKeyBytes.toString('base64');

  const messageBytes = Buffer.from(secretValue);
  const keyBytes = Buffer.from(dummyPublicKeyBase64, 'base64');
  const sealed = sodium.seal(messageBytes, keyBytes);
  const sealedBase64 = Buffer.from(sealed).toString('base64');

  assert(sealed.length === messageBytes.length + 48, 'Sealed box adds exact 48-byte libsodium overhead');
  assert(sealedBase64.length > 0, 'Sealed box encodes to valid base64 string for GitHub API PUT');
  assert(!sealedBase64.includes(secretValue), 'Sealed ciphertext completely masks the raw secret value');

  // 3. GitHub App Verification Guards
  let threwOnInvalidId = false;
  try {
    await PortalGithubService.verifyInstallation('non-numeric-id');
  } catch (err: any) {
    threwOnInvalidId = err.message.includes('numeric');
  }
  assert(threwOnInvalidId, 'verifyInstallation rejects non-numeric installation IDs');

  // 4. File Length & Rule 12 Check
  const filesToCheck = [
    'backend/services/core-api/src/modules/portal/portal.github.service.ts',
    'backend/services/core-api/src/modules/portal/portal.github.repos.service.ts',
    'backend/services/core-api/src/modules/portal/portal.github.controller.ts',
    'backend/services/core-api/src/modules/portal/portal.routes.ts',
  ];

  for (const f of filesToCheck) {
    const fullPath = path.resolve(process.cwd(), f);
    const content = fs.readFileSync(fullPath, 'utf8');
    const lines = content.split('\n').length;
    assert(lines <= 250, `Rule 12 compliant: ${path.basename(f)} (${lines} lines <= 250)`);
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

runSuite().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});

