/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Organization Hygiene Test Suite (Rule 16 §11.1, Rule 17 §3.3)
 *
 * Validates:
 *  - test-residue detection for the names the suites actually send
 *  - no false positive on a plausible real client
 *  - migration 0045 is additive, adds both columns, indexes them, and blocks
 *    hard deletes on real organizations
 *  - the tenant listing is bounded and filters test rows by default
 *  - every organization-creation path records its origin
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  looksLikeTestResidue,
  originForTestAwareness,
  testResidueReasons,
} from '../services/core-api/src/modules/system/org-hygiene';

let totalTests = 0;
let passedTests = 0;

function it(description: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

const ROOT = path.resolve(__dirname, '..', '..');
const read = (...parts: string[]) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

console.log('--- Organization Hygiene Tests ---');

it('flags the exact organization names the suites create', () => {
  const names = [
    'Plivo Enterprise Org k3j9x',
    'Marketplace Enterprise Org abc12',
    'CRM 360 Org m1n2o',
    'Nasven CRM Enterprise Org',
    'Books Mesh Enterprise',
    'Varanasi Sanskrit Vishwavidyalaya Test',
    'Nasven Test Gurukul',
  ];
  for (const name of names) {
    assert.ok(looksLikeTestResidue({ name }), `${name} should be flagged`);
    assert.ok(testResidueReasons({ name }).length > 0);
  }
});

it('does not flag a plausible real client name', () => {
  for (const name of ['Sharma Traders', 'Avantika Frozen Foods', 'Adarsh Gurukul Samiti', 'Navasanganakah Multiventures']) {
    assert.strictEqual(looksLikeTestResidue({ name }), false, `${name} must not be flagged`);
  }
});

it('flags a real-looking name when every owner email is a test address', () => {
  assert.ok(looksLikeTestResidue({ name: 'Sharma Traders', ownerEmails: ['qa+1@example.com'] }));
  assert.strictEqual(
    looksLikeTestResidue({ name: 'Sharma Traders', ownerEmails: ['owner@sharmatraders.in'] }),
    false
  );
});

it('a single real owner email clears the email signal', () => {
  assert.strictEqual(
    looksLikeTestResidue({ name: 'Sharma Traders', ownerEmails: ['test@example.com', 'owner@sharmatraders.in'] }),
    false
  );
});

it('originForTestAwareness marks test runs as TEST, real runs as intended', () => {
  const env = process.env as Record<string, string | undefined>;
  const previous = env.NODE_ENV;
  env.NODE_ENV = 'test';
  assert.strictEqual(originForTestAwareness('REGISTER'), 'TEST');
  env.NODE_ENV = 'production';
  assert.strictEqual(originForTestAwareness('REGISTER'), 'REGISTER');
  assert.strictEqual(originForTestAwareness('ADMIN'), 'ADMIN');
  if (previous === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = previous;
});

it('migration 0045 is additive and adds both hygiene columns', () => {
  const sql = read('backend', 'shared', 'database', 'migrations', '0045_organizations_hygiene.sql');
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS created_via'), 'created_via column');
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS is_test'), 'is_test column');
  assert.ok(/CREATE INDEX IF NOT EXISTS idx_orgs_is_test_created/.test(sql), 'is_test index');
  assert.ok(!/DROP TABLE/i.test(sql), 'migration must never drop a table');
  assert.ok(!/DROP COLUMN/i.test(sql), 'migration must never drop a column');
});

it('migration 0045 blocks hard deletes on real organizations only', () => {
  const sql = read('backend', 'shared', 'database', 'migrations', '0045_organizations_hygiene.sql');
  assert.ok(/CREATE TRIGGER trg_block_org_delete/.test(sql), 'delete guard trigger');
  assert.ok(/IF OLD\.is_test THEN/.test(sql), 'test rows stay removable by a human');
  assert.ok(/RAISE EXCEPTION/.test(sql), 'real rows raise instead of deleting');
});

it('tenant listing is bounded, searchable and hides test rows by default', () => {
  const controller = read('backend', 'services', 'core-api', 'src', 'modules', 'system', 'system.controller.ts');
  assert.ok(controller.includes('LIMIT $5 OFFSET $6'), 'bounded listing');
  assert.ok(controller.includes('o.is_test = FALSE'), 'test rows hidden by default');
  assert.ok(controller.includes("c.req.query('includeTest')"), 'explicit opt-in to see test rows');
  assert.ok(controller.includes('count(*)::int AS total'), 'total for pagination');
});

it('every organization-creation path records created_via', () => {
  const paths = [
    ['backend', 'services', 'core-api', 'src', 'modules', 'system', 'tenant.service.ts'],
    ['backend', 'services', 'core-api', 'src', 'modules', 'auth', 'auth.service.ts'],
    ['backend', 'services', 'core-api', 'src', 'modules', 'auth', 'multi-org.service.ts'],
    ['backend', 'services', 'core-api', 'src', 'modules', 'auth', 'business-org.service.ts'],
  ];
  for (const parts of paths) {
    const source = read(...parts);
    assert.ok(
      source.includes('INSERT INTO organizations') && source.includes('created_via'),
      `${parts[parts.length - 1]} must write created_via`
    );
    assert.ok(
      source.includes('originForTestAwareness('),
      `${parts[parts.length - 1]} must route its origin through org-hygiene`
    );
  }
});

it('the flagging script is dry-run by default', () => {
  const script = read('backend', 'scripts', 'flag-test-orgs.ts');
  assert.ok(script.includes("process.argv.includes('--apply')"), 'explicit --apply');
  assert.ok(script.includes('DRY RUN'), 'prints a dry-run notice');
  assert.ok(!/DELETE FROM organizations/i.test(script), 'never deletes organizations');
});

console.log(`\n${passedTests} passed, ${totalTests - passedTests} failed`);
