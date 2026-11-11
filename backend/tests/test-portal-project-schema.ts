/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * No-DB suite: Client Portal project schema + audit scrubbing (Rule 16 §6)
 *
 * Covers: migration 0043 / schema.sql tenancy + index laws, the append-only
 * audit contract, and the guarantee that a secret never reaches the trail.
 * Usage: npx tsx backend/tests/test-portal-project-schema.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { scrubMeta } from '../services/core-api/src/modules/portal/portal.audit.scrub';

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

function main() {
  console.log('--- Client Portal project schema & audit ---');

  const root = path.resolve(__dirname, '..');
  const migration = fs.readFileSync(
    path.join(root, 'shared/database/migrations/0043_portal_projects_and_runs.sql'),
    'utf8'
  );
  const schema = fs.readFileSync(path.join(root, 'shared/database/schema.sql'), 'utf8');

  for (const [label, sql] of [
    ['migration 0043', migration],
    ['schema.sql mirror', schema],
  ] as const) {
    for (const table of ['portal_projects', 'portal_runs', 'portal_audit_log']) {
      assert(
        sql.includes(`CREATE TABLE IF NOT EXISTS ${table}`),
        `${label}: ${table} exists`
      );
    }
    assert(
      sql.includes('idx_portal_projects_org_created') &&
        sql.includes('idx_portal_runs_org_project') &&
        sql.includes('idx_portal_audit_org_created'),
      `${label}: composite (org_id, created_at DESC) indexes present`
    );
    // 0043 adds exactly three tenant-bound tables: projects, runs, audit.
    assert(
      (sql.match(/org_id UUID NOT NULL REFERENCES organizations\(id\)/g) || []).length >= 3,
      `${label}: every portal table is tenant-bound by org_id`
    );
    assert(
      sql.includes('uq_portal_projects_org_domain'),
      `${label}: one live project per (org, domain)`
    );
  }

  assert(
    migration.includes('BEGIN;') && migration.includes('COMMIT;'),
    'Migration 0043 is atomic'
  );
  assert(!migration.includes('DROP TABLE'), 'Migration 0043 is additive only');

  // Append-only contract: the audit table must not be updated or deleted.
  const auditWrites = migration
    .split('\n')
    .filter((line) => /UPDATE\s+portal_audit_log|DELETE\s+FROM\s+portal_audit_log/i.test(line));
  assert(auditWrites.length === 0, 'portal_audit_log is never updated or deleted in DDL');

  // Secret scrubbing (Rule 16 §3.2)
  const scrubbed = scrubMeta({
    provider: 'github',
    secret: 'ghs_supersecret',
    access_token: 'abc',
    privateKey: 'pem',
    domain: 'avantikafrozen.com',
  });
  assert(scrubbed.secret === '[REDACTED]', 'Secret values are redacted');
  assert(scrubbed.access_token === '[REDACTED]', 'Token values are redacted');
  assert(scrubbed.privateKey === '[REDACTED]', 'Key material is redacted');
  assert(scrubbed.provider === 'github', 'Non-secret metadata survives');
  assert(scrubbed.domain === 'avantikafrozen.com', 'Domain metadata survives');
  assert(Object.keys(scrubMeta(undefined)).length === 0, 'Missing meta becomes an empty object');

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
