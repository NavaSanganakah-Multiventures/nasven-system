/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Sites core test — no database required.
 * Covers the publish gate, which is where every compliance and billing rule lands.
 */

import assert from 'node:assert';
import { evaluatePublishGate } from '../services/core-api/src/modules/tenant-sites/tenant-sites.gate';
import type { PublishEntitlement as Entitlement } from '../services/core-api/src/modules/tenant-sites/tenant-sites.gate';

const activePaid: Entitlement = {
  active: true,
  allowsPublish: true,
};

const freePlan: Entitlement = {
  active: true,
  allowsPublish: false,
};

const expired: Entitlement = {
  active: false,
  allowsPublish: true,
};

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

check('verified + active paid plan can publish', () => {
  const r = evaluatePublishGate({ status: 'DRAFT', isVerified: true, entitlement: activePaid });
  assert.strictEqual(r.allowed, true);
});

check('suspended site is blocked even with a paid plan', () => {
  const r = evaluatePublishGate({ status: 'SUSPENDED', isVerified: true, entitlement: activePaid });
  assert.strictEqual(r.allowed, false);
  assert.strictEqual(r.code, 'SITE_SUSPENDED');
});

check('unverified site is blocked before any billing check', () => {
  const r = evaluatePublishGate({ status: 'DRAFT', isVerified: false, entitlement: activePaid });
  assert.strictEqual(r.allowed, false);
  assert.strictEqual(r.code, 'SITE_NOT_VERIFIED');
});

check('no subscription means SUBSCRIPTION_REQUIRED', () => {
  const r = evaluatePublishGate({ status: 'DRAFT', isVerified: true, entitlement: null });
  assert.strictEqual(r.allowed, false);
  assert.strictEqual(r.code, 'SUBSCRIPTION_REQUIRED');
});

check('expired subscription is not active', () => {
  const r = evaluatePublishGate({ status: 'DRAFT', isVerified: true, entitlement: expired });
  assert.strictEqual(r.allowed, false);
  assert.strictEqual(r.code, 'SUBSCRIPTION_REQUIRED');
});

check('free plan without publish feature needs an upgrade', () => {
  const r = evaluatePublishGate({ status: 'DRAFT', isVerified: true, entitlement: freePlan });
  assert.strictEqual(r.allowed, false);
  assert.strictEqual(r.code, 'UPGRADE_REQUIRED');
});

console.log(`\nTenant Sites core: ${passed} checks passed.`);
