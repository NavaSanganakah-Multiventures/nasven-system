/**
 * End-to-end check for the GST credential vault against a real PostgreSQL.
 * Proves: secrets are encrypted at rest, masked in the API, decryptable only
 * server-side, and that a missing provider URL never reports a fake success.
 */

import { db } from '../services/core-api/src/core/db/pool';
import {
  saveCredentials,
  listCredentials,
  getDecryptedCredential,
  testCredential,
  deleteCredential,
} from '../services/core-api/src/modules/books/books.credentials.service';

let pass = 0;
let fail = 0;
function check(cond: boolean, name: string, detail = '') {
  if (cond) { console.log(`[PASS] ${name}`); pass++; }
  else { console.error(`[FAIL] ${name} ${detail}`); fail++; }
}

async function main() {
  if (!String(process.env.PGDATABASE || '').endsWith('_test')) {
    console.error('Refusing to run: PGDATABASE must end with _test');
    process.exit(2);
  }
  const tag = Date.now().toString(36);
  const org = await db.query(
    `INSERT INTO organizations (name, slug, org_type) VALUES ('Credential Test', $1, 'BUSINESS') RETURNING id`,
    [`cred-${tag}`]
  );
  const orgId = org.rows[0].id;

  const saved = await saveCredentials(orgId, {
    provider: 'GSP',
    providerName: 'iris',
    gstin: '23AAMCN2157L1Z8',
    environment: 'PRODUCTION',
    baseUrl: 'https://sandbox.example.invalid/gst',
    clientId: 'client-abc',
    clientSecret: 'super-secret-value',
    username: 'taxpayer@example.com',
    password: 'hunter2-but-longer',
  });
  check(Boolean(saved.id), 'Credential saved');
  check(saved.status === 'PENDING', 'New credential starts PENDING', saved.status);
  check(saved.hasSecret === true, 'Dashboard knows a secret exists');

  // Secrets must never appear in the public shape
  const publicJson = JSON.stringify(saved);
  check(!publicJson.includes('super-secret-value'), 'Client secret is not returned');
  check(!publicJson.includes('hunter2'), 'Password is not returned');

  // Ciphertext in the database, not plaintext
  const raw = await db.query(
    `SELECT client_secret_enc, password_enc FROM books_gst_credentials WHERE id = $1`,
    [saved.id]
  );
  const cipher = String(raw.rows[0].client_secret_enc || '');
  check(cipher.startsWith('v1:'), 'Stored value is versioned ciphertext', cipher.slice(0, 12));
  check(!cipher.includes('super-secret-value'), 'Plaintext is not stored');

  // Server-side decryption round-trips
  const decrypted = await getDecryptedCredential(orgId, '23AAMCN2157L1Z8', 'PRODUCTION');
  check(decrypted?.clientSecret === 'super-secret-value', 'Decryption round-trips the client secret');
  check(decrypted?.username === 'taxpayer@example.com', 'Decryption round-trips the username');

  // Listing stays masked
  const list = await listCredentials(orgId);
  check(list.length === 1, 'Credential appears in the list');
  check(!JSON.stringify(list).includes('super-secret-value'), 'List response carries no secrets');

  // A connection test without a reachable provider must not claim success
  const tested = await testCredential(orgId, saved.id);
  check(tested.ok === false, 'Unreachable provider is reported as a failure', tested.status);
  check(tested.status === 'FAILED', 'Status becomes FAILED, not CONNECTED', tested.status);

  // Delete
  const removed = await deleteCredential(orgId, saved.id);
  check(removed, 'Credential deleted');
  const after = await listCredentials(orgId);
  check(after.length === 0, 'List is empty after deletion');

  console.log(`\n${pass} passed, ${fail} failed`);
  await db.close();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((err) => { console.error('HARNESS ERROR:', err); process.exit(2); });
