/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * No-DB suite: Client Portal credential vault (Rule 16 §3, Rule 06 §5.4)
 *
 * Covers: GCM round-trip, per-row IV, tamper rejection, key_version rotation,
 * response-safe description, and the migration/schema tenancy laws.
 * Runs without a database. Usage: npx tsx backend/tests/test-portal-connections-vault.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { PortalCryptoService } from '../services/core-api/src/modules/portal/portal.crypto.service';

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

function throws(fn: () => unknown): boolean {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

const KEY_A = 'a'.repeat(64);
const KEY_B = 'b'.repeat(64);

function resetKeys() {
  process.env.PORTAL_ENCRYPTION_KEY = KEY_A;
  delete process.env.PORTAL_ENCRYPTION_KEY_PREVIOUS;
  process.env.PORTAL_ENCRYPTION_KEY_VERSION = '1';
}

function main() {
  console.log('--- Client Portal credential vault ---');

  // 1. Round-trip
  resetKeys();
  const secret = 'ghs_installation_token_value_1234567890';
  const stored = PortalCryptoService.encrypt(secret);
  const restored = PortalCryptoService.decrypt(
    stored.secretCiphertext,
    stored.secretIv,
    stored.keyVersion
  );
  assert(restored === secret, 'Credential round-trips through the vault');
  assert(stored.keyVersion === 1, 'New row records the current key_version');
  assert(
    !stored.secretCiphertext.includes(secret),
    'Ciphertext does not contain the plaintext'
  );

  // 2. Per-row IV
  const second = PortalCryptoService.encrypt(secret);
  assert(
    second.secretIv !== stored.secretIv,
    'Two rows of the same secret get different IVs'
  );
  assert(
    second.secretCiphertext !== stored.secretCiphertext,
    'Two rows of the same secret get different ciphertexts'
  );
  assert(
    Buffer.from(stored.secretIv, 'base64').length === 12,
    'IV is 12 bytes (GCM nonce)'
  );

  // 3. Tamper detection
  const payload = Buffer.from(stored.secretCiphertext, 'base64');
  payload[payload.length - 1] = payload[payload.length - 1] ^ 0xff;
  const tampered = payload.toString('base64');
  assert(
    throws(() =>
      PortalCryptoService.decrypt(tampered, stored.secretIv, stored.keyVersion)
    ),
    'Tampered ciphertext is rejected by the auth tag'
  );

  // 4. Empty input refused
  assert(throws(() => PortalCryptoService.encrypt('')), 'Empty credential is refused');

  // 5. Rotation: old row readable with the previous key
  resetKeys();
  const oldRow = PortalCryptoService.encrypt('razorpay_key_id=rzp_live_abc');
  process.env.PORTAL_ENCRYPTION_KEY = KEY_B;
  process.env.PORTAL_ENCRYPTION_KEY_PREVIOUS = KEY_A;
  process.env.PORTAL_ENCRYPTION_KEY_VERSION = '2';
  const newRow = PortalCryptoService.encrypt('razorpay_key_id=rzp_live_abc');
  assert(newRow.keyVersion === 2, 'Rotation stamps the new key_version');
  assert(
    PortalCryptoService.decrypt(oldRow.secretCiphertext, oldRow.secretIv, 1) ===
      'razorpay_key_id=rzp_live_abc',
    'Old row decrypts with the previous key after rotation'
  );
  assert(
    PortalCryptoService.decrypt(newRow.secretCiphertext, newRow.secretIv, 2) ===
      'razorpay_key_id=rzp_live_abc',
    'New row decrypts with the current key'
  );

  // 6. Rotation gap is loud, never silent
  process.env.PORTAL_ENCRYPTION_KEY_VERSION = '4';
  delete process.env.PORTAL_ENCRYPTION_KEY_PREVIOUS;
  assert(
    throws(() =>
      PortalCryptoService.decrypt(oldRow.secretCiphertext, oldRow.secretIv, 1)
    ),
    'A key generation with no key available throws instead of guessing'
  );

  // 7. Response-safe description
  resetKeys();
  const described = PortalCryptoService.describeStoredSecret(1) as Record<string, unknown>;
  const serialised = JSON.stringify(described);
  assert(described.stored === true, 'Description states a secret is stored');
  assert(
    !serialised.includes(secret) && !serialised.includes('ciphertext'),
    'Description never carries the secret or the ciphertext'
  );

  // 8. Migration and schema laws
  const root = path.resolve(__dirname, '..');
  const migration = fs.readFileSync(
    path.join(root, 'shared/database/migrations/0042_portal_connections.sql'),
    'utf8'
  );
  const schema = fs.readFileSync(path.join(root, 'shared/database/schema.sql'), 'utf8');

  for (const [label, sql] of [
    ['migration 0042', migration],
    ['schema.sql mirror', schema],
  ] as const) {
    assert(sql.includes('CREATE TABLE IF NOT EXISTS portal_connections'), `${label}: table exists`);
    assert(
      /org_id UUID NOT NULL REFERENCES organizations\(id\)/.test(sql),
      `${label}: org_id is mandatory and tenant-bound`
    );
    assert(
      sql.includes('(org_id, created_at DESC)'),
      `${label}: composite B-Tree index on (org_id, created_at DESC)`
    );
    assert(
      sql.includes('uq_portal_connection_org_provider'),
      `${label}: one connection per (org, provider)`
    );
    assert(
      sql.includes('secret_ciphertext') &&
        sql.includes('secret_iv') &&
        sql.includes('key_version'),
      `${label}: ciphertext, IV and key_version columns exist`
    );
  }
  assert(
    migration.includes('BEGIN;') && migration.includes('COMMIT;'),
    'Migration 0042 is atomic'
  );
  assert(
    !/ALTER TABLE (?!portal_connections)/.test(migration) &&
      !migration.includes('DROP TABLE'),
    'Migration 0042 is additive only (no drops, no foreign-table alters)'
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
