/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Security regression tests for storage path traversal & subscription payment guard.
 *
 * Run: npx tsx backend/tests/test-security-storage-and-subscriptions.ts
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Hono } from 'hono';

const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'nasven-vault-test-'));
process.env.STORAGE_VAULT_PATH = tmpVault;

async function main() {
  const { NodeStorageAdapter } = await import(
    '../services/core-api/src/core/adapters/storage/storage.node.ts'
  );
  const { StorageController } = await import(
    '../services/core-api/src/modules/storage/storage.controller.ts'
  );
  const { SubscriptionController } = await import(
    '../services/core-api/src/modules/subscriptions/subscription.controller.ts'
  );
  const { db } = await import('../services/core-api/src/core/db/pool.ts');

  // Seed public & private files inside the vault
  fs.mkdirSync(path.join(tmpVault, 'public'), { recursive: true });
  fs.mkdirSync(path.join(tmpVault, 'private'), { recursive: true });
  fs.writeFileSync(path.join(tmpVault, 'public', 'ok.txt'), 'public-ok');
  fs.writeFileSync(path.join(tmpVault, 'private', 'secret.txt'), 'top-secret');

  const adapter = new NodeStorageAdapter();
  let passed = 0;

  // 1. Legitimate vault reads work
  const okBuf = await adapter.getFile('public/ok.txt');
  assert.equal(okBuf.toString(), 'public-ok');
  console.log('[PASS] NodeStorageAdapter reads legitimate public file');
  passed++;

  // 2. Traversal outside vault and null bytes are blocked
  await assert.rejects(
    () => adapter.getFile('public/../../etc/passwd'),
    /path traversal blocked/i
  );
  await assert.rejects(
    () => adapter.getFile('public/ok.txt\0.pdf'),
    /path traversal blocked/i
  );
  console.log('[PASS] NodeStorageAdapter blocks traversal and null bytes');
  passed++;

  // 3. StorageController.getPublicFile blocks traversal into private zone
  const app = new Hono();
  app.get('/public/:file_id', StorageController.getPublicFile);

  const traversalRes = await app.request('/public/..%2Fprivate%2Fsecret.txt');
  assert.equal(traversalRes.status, 400);
  const traversalJson = (await traversalRes.json()) as { error?: { code?: string } };
  assert.equal(traversalJson.error?.code, 'INVALID_FILE_ID');
  console.log('[PASS] StorageController.getPublicFile rejects encoded traversal (400 INVALID_FILE_ID)');
  passed++;

  const backslashRes = await app.request('/public/..%5Cprivate%5Csecret.txt');
  assert.equal(backslashRes.status, 400);
  console.log('[PASS] StorageController.getPublicFile rejects backslash traversal (400)');
  passed++;

  const validRes = await app.request('/public/ok.txt');
  assert.equal(validRes.status, 200);
  assert.equal(await validRes.text(), 'public-ok');
  console.log('[PASS] StorageController.getPublicFile serves valid public file');
  passed++;

  // 4. SubscriptionController.subscribe blocks unpaid paid plans for non-superadmin
  const subApp = new Hono();
  subApp.use('*', async (c, next) => {
    c.set('user' as never, { userId: 'u_test', orgId: 'org_test', isSuperAdmin: false } as never);
    c.set('orgId' as never, 'org_test' as never);
    await next();
  });
  subApp.post('/subscribe', SubscriptionController.subscribe);

  // Mock db.query temporarily to test paid-plan guard without live Postgres
  const origQuery = db.query.bind(db);
  (db as any).query = async (sql: string) => {
    if (sql.includes('FROM organizations')) return { rows: [{ verification_status: 'VERIFIED' }] };
    if (sql.includes('FROM subscription_plans')) {
      return {
        rows: [{ plan_id: 'plan_vedic_os_enterprise', name: 'Vedic OS Enterprise', price_monthly: 4999, price_yearly: 49990 }],
      };
    }
    return { rows: [] };
  };
  try {
    const unpaidRes = await subApp.request('/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ planId: 'plan_vedic_os_enterprise', billingCycle: 'MONTHLY' }),
    });
    assert.equal(unpaidRes.status, 402);
    const unpaidJson = (await unpaidRes.json()) as { error?: { code?: string } };
    assert.equal(unpaidJson.error?.code, 'PAYMENT_REQUIRED');
    console.log('[PASS] SubscriptionController.subscribe blocks unverified paid-plan upgrade (402 PAYMENT_REQUIRED)');
    passed++;
  } finally {
    (db as any).query = origQuery;
  }

  fs.rmSync(tmpVault, { recursive: true, force: true });
  console.log(`\n${passed} passed, 0 failed`);
}

main().catch((err) => {
  fs.rmSync(tmpVault, { recursive: true, force: true });
  console.error(err);
  process.exit(1);
});
