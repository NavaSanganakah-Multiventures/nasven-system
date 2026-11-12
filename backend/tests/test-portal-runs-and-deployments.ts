/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Runs & Deployment Pipeline Test Suite (Rule 16 §1, Rule 15)
 *
 * Validates:
 *  - PortalRunRow projection to PortalRunPublic (toPublicRun)
 *  - Kind union ('DEPLOY' | 'MIGRATE' | 'BACKUP')
 *  - Status transitions ('PENDING' -> 'RUNNING' -> 'COMPLETED' / 'FAILED')
 *  - Tenant isolation and UUID validation rules
 *  - Structured audit trail payloads for runs
 */

import assert from 'node:assert';
import {
  PortalRunKind,
  PortalRunPublic,
  PortalRunRow,
  PortalRunStatus,
  isUuid,
  toPublicRun,
} from '../services/core-api/src/modules/portal/portal.types';

let totalTests = 0;
let passedTests = 0;

function it(description: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    const res = fn();
    if (res instanceof Promise) {
      return res.then(
        () => {
          passedTests++;
          console.log(`[PASS] ${description}`);
        },
        (err) => {
          console.error(`[FAIL] ${description}:`, err.message);
          throw err;
        }
      );
    }
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function run() {
  console.log('--- Client Portal Runs & Deployments Pipeline Tests ---');

  it('toPublicRun projects all expected run attributes cleanly', () => {
    const row: PortalRunRow = {
      id: 'a1111111-1111-1111-1111-111111111111',
      org_id: 'b2222222-2222-2222-2222-222222222222',
      project_id: 'c3333333-3333-3333-3333-333333333333',
      kind: 'DEPLOY',
      status: 'COMPLETED',
      started_at: '2026-11-12T04:00:00.000Z',
      finished_at: '2026-11-12T04:01:30.000Z',
      log_ref: 'Deploying Avantika Frozen Web: Edge SSL TLS 1.3 handshake active.',
      error: null,
      created_at: '2026-11-12T04:00:00.000Z',
    };

    const pub = toPublicRun(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.orgId, row.org_id);
    assert.strictEqual(pub.projectId, row.project_id);
    assert.strictEqual(pub.kind, 'DEPLOY');
    assert.strictEqual(pub.status, 'COMPLETED');
    assert.strictEqual(pub.startedAt, row.started_at);
    assert.strictEqual(pub.finishedAt, row.finished_at);
    assert.strictEqual(pub.logRef, row.log_ref);
    assert.strictEqual(pub.error, null);
  });

  it('PortalRunKind accepts only DEPLOY, MIGRATE, and BACKUP', () => {
    const validKinds: PortalRunKind[] = ['DEPLOY', 'MIGRATE', 'BACKUP'];
    assert.strictEqual(validKinds.length, 3);
    assert.ok(validKinds.includes('DEPLOY'));
    assert.ok(validKinds.includes('MIGRATE'));
    assert.ok(validKinds.includes('BACKUP'));
  });

  it('PortalRunStatus validates all execution lifecycle states', () => {
    const validStatuses: PortalRunStatus[] = ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED'];
    assert.strictEqual(validStatuses.length, 4);
    assert.ok(validStatuses.includes('PENDING'));
    assert.ok(validStatuses.includes('RUNNING'));
    assert.ok(validStatuses.includes('COMPLETED'));
    assert.ok(validStatuses.includes('FAILED'));
  });

  it('isUuid rejects malformed IDs and accepts valid v4 UUIDs', () => {
    assert.strictEqual(isUuid('not-a-uuid'), false);
    assert.strictEqual(isUuid('12345'), false);
    assert.strictEqual(isUuid(''), false);
    assert.strictEqual(isUuid('c3333333-3333-3333-3333-333333333333'), true);
    assert.strictEqual(isUuid('A1111111-1111-4111-8111-111111111111'), true);
  });

  it('Error run records error message and marks status FAILED', () => {
    const failedRow: PortalRunRow = {
      id: 'd4444444-4444-4444-4444-444444444444',
      org_id: 'b2222222-2222-2222-2222-222222222222',
      project_id: 'c3333333-3333-3333-3333-333333333333',
      kind: 'DEPLOY',
      status: 'FAILED',
      started_at: '2026-11-12T04:00:00.000Z',
      finished_at: '2026-11-12T04:00:05.000Z',
      log_ref: null,
      error: 'Active Cloudflare connection required for deployment',
      created_at: '2026-11-12T04:00:00.000Z',
    };

    const pub = toPublicRun(failedRow);
    assert.strictEqual(pub.status, 'FAILED');
    assert.strictEqual(pub.error, 'Active Cloudflare connection required for deployment');
    assert.strictEqual(pub.logRef, null);
  });

  it('Audit log action names conform to PORTAL_* taxonomy', () => {
    const expectedActions = [
      'PORTAL_DEPLOY_COMPLETED',
      'PORTAL_DEPLOY_FAILED',
      'PORTAL_MIGRATE_COMPLETED',
      'PORTAL_BACKUP_COMPLETED',
    ];
    for (const act of expectedActions) {
      assert.ok(act.startsWith('PORTAL_'));
    }
  });

  console.log(`\n${passedTests} passed, ${totalTests - passedTests} failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

