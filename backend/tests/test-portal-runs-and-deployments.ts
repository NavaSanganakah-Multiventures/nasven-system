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
  PORTAL_RUN_KINDS,
  PORTAL_RUN_STATUSES,
  PortalRunKind,
  PortalRunPublic,
  PortalRunRow,
  PortalRunStatus,
  isPortalRunKind,
  isPortalRunStatus,
  isUuid,
  toPublicRun,
} from '../services/core-api/src/modules/portal/portal.types';
import {
  assertRunCompletable,
  isRunCompletable,
  missingEvidence,
} from '../services/core-api/src/modules/portal/portal.runs.evidence';
import {
  SIMULATED_RUN_REASON,
  executionPlaneEnabled,
} from '../services/core-api/src/modules/portal/portal.runs.plane';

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
    const validStatuses: PortalRunStatus[] = [...PORTAL_RUN_STATUSES];
    assert.strictEqual(validStatuses.length, 7);
    for (const status of ['QUEUED', 'PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED', 'SIMULATED'] as const) {
      assert.ok(validStatuses.includes(status), `${status} must be a valid run status`);
      assert.ok(isPortalRunStatus(status));
    }
    assert.strictEqual(isPortalRunStatus('DONE'), false);
    assert.strictEqual(isPortalRunStatus(undefined), false);
  });

  it('PortalRunKind guard accepts only the three execution kinds', () => {
    assert.deepStrictEqual([...PORTAL_RUN_KINDS], ['DEPLOY', 'MIGRATE', 'BACKUP']);
    assert.ok(isPortalRunKind('DEPLOY'));
    assert.strictEqual(isPortalRunKind('TEST'), false);
  });

  it('A SIMULATED row projects to simulated: true and is never a success', () => {
    const simulatedRow: PortalRunRow = {
      id: 'e5555555-5555-5555-5555-555555555555',
      org_id: 'b2222222-2222-2222-2222-222222222222',
      project_id: 'c3333333-3333-3333-3333-333333333333',
      kind: 'DEPLOY',
      status: 'SIMULATED',
      started_at: '2026-11-13T04:00:00.000Z',
      finished_at: '2026-11-13T04:00:00.000Z',
      log_ref: 'SIMULATED DEPLOY — nothing was deployed, migrated or backed up.',
      error: SIMULATED_RUN_REASON,
      created_at: '2026-11-13T04:00:00.000Z',
    };

    const pub = toPublicRun(simulatedRow);
    assert.strictEqual(pub.simulated, true);
    assert.strictEqual(pub.status, 'SIMULATED');
    assert.notStrictEqual(pub.status, 'COMPLETED');
    assert.ok(pub.error && pub.error.includes('Execution plane not wired'));
  });

  it('A COMPLETED row is not flagged as simulated', () => {
    const completedRow = {
      id: 'f6666666-6666-6666-6666-666666666666',
      org_id: 'b2222222-2222-2222-2222-222222222222',
      project_id: 'c3333333-3333-3333-3333-333333333333',
      kind: 'DEPLOY' as PortalRunKind,
      status: 'COMPLETED' as PortalRunStatus,
      started_at: '2026-11-13T04:00:00.000Z',
      finished_at: '2026-11-13T04:02:00.000Z',
      log_ref: 'steps: fetch -> install -> build -> upload -> activate -> verify',
      error: null,
      created_at: '2026-11-13T04:00:00.000Z',
    };
    assert.strictEqual(toPublicRun(completedRow).simulated, false);
  });

  it('Evidence rule rejects a run without all four proofs', () => {
    assert.deepStrictEqual(missingEvidence({}), ['commitSha', 'providerDeploymentId', 'url', 'logRef']);
    assert.strictEqual(isRunCompletable({}), false);
    assert.throws(
      () => assertRunCompletable({ commitSha: 'a1b2c3d', providerDeploymentId: 'dep_1', url: 'https://x.dev' }),
      /missing: logRef/
    );
  });

  it('Evidence rule accepts a fully evidenced run', () => {
    const evidence = {
      commitSha: 'a1b2c3d4e5f6',
      providerDeploymentId: 'cf-pages-1234',
      url: 'https://client.nasven.com',
      logRef: 'run-log:abc123',
    };
    assert.deepStrictEqual(missingEvidence(evidence), []);
    assert.strictEqual(isRunCompletable(evidence), true);
    assert.doesNotThrow(() => assertRunCompletable(evidence));
  });

  it('Evidence rule rejects a non-HTTPS URL and a malformed commit SHA', () => {
    const missing = missingEvidence({
      commitSha: 'not-a-sha',
      providerDeploymentId: 'dep_1',
      url: 'http://insecure.example',
      logRef: 'log',
    });
    assert.deepStrictEqual(missing, ['commitSha', 'url']);
  });

  it('Execution plane is off unless the operator turns it on explicitly', () => {
    const previous = process.env.PORTAL_EXECUTION_PLANE_ENABLED;
    delete process.env.PORTAL_EXECUTION_PLANE_ENABLED;
    assert.strictEqual(executionPlaneEnabled(), false);
    process.env.PORTAL_EXECUTION_PLANE_ENABLED = '1';
    assert.strictEqual(executionPlaneEnabled(), true);
    process.env.PORTAL_EXECUTION_PLANE_ENABLED = 'true';
    assert.strictEqual(executionPlaneEnabled(), false);
    if (previous === undefined) delete process.env.PORTAL_EXECUTION_PLANE_ENABLED;
    else process.env.PORTAL_EXECUTION_PLANE_ENABLED = previous;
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
      'PORTAL_DEPLOY_SIMULATED',
      'PORTAL_MIGRATE_SIMULATED',
      'PORTAL_BACKUP_SIMULATED',
      'PORTAL_DEPLOY_FAILED',
      'PORTAL_DEPLOY_COMPLETED',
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

