// Run only against a disposable local PostgreSQL database after migration 0110.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { app } from '../services/core-api/src/index';
import { TenantService } from '../services/core-api/src/modules/system/tenant.service';
import { MultiOrgService } from '../services/core-api/src/modules/auth/multi-org.service';
import { PhoneConflict } from '../services/core-api/src/modules/auth/registration-transaction';

async function run() {
  assert.equal(process.env.USE_REAL_DB, 'true');
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(new URL(process.env.DATABASE_URL!).hostname, '127.0.0.1');
  const key = randomUUID().replaceAll('-', '').slice(0, 12);
  const password = randomUUID() + 'Aa9!';
  const phone = '202' + String(Date.now()).slice(-7);
  const formatted = '+1 (' + phone.slice(0, 3) + ') ' + phone.slice(3);
  const email = key + '@example.invalid';
  const register = (address: string, number: string, orgName: string) =>
    app.request('/api/v1/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: address, password, fullName: 'Identity Test', phone: number, orgName }),
    });

  const results = await Promise.all([
    register(email, formatted, key + 'A'), register(' ' + email.toUpperCase() + ' ', formatted, key + 'B'),
  ]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  const clash = await register('other' + email, '1' + phone, key + 'C');
  assert.equal(clash.status, 409);
  assert.equal((await clash.json() as {error: {code: string}}).error.code, 'PHONE_EXISTS');
  const input = {name: key + 'D', ownerEmail: 'other' + email, ownerPhone: '1' + phone,
    ownerPassword: password, ownerName: 'Identity Test'};
  await assert.rejects(MultiOrgService.registerOrganization(input), PhoneConflict);
  await assert.rejects(TenantService.createOrganization(input), PhoneConflict);
  const count = await db.query('SELECT count(*)::int AS n FROM organizations WHERE name LIKE $1', [key + '%']);
  assert.equal(count.rows[0].n, 1);

  const keys = await db.query(`SELECT
    nasven_email_key_v1('A.B+test@googlemail.com') = nasven_email_key_v1('ab@gmail.com') AS gmail,
    nasven_email_key_v1('a.b+test@example.org') <> nasven_email_key_v1('ab@example.org') AS other,
    nasven_phone_key_v1(NULL) IS NULL AS optional`);
  assert.deepEqual(keys.rows[0], {gmail: true, other: true, optional: true});
  await assert.rejects(db.transaction(async q => {
    for (const address of [key + '@gmail.com', key + '+tag@gmail.com']) {
      await q("INSERT INTO users (email,full_name,password_hash) VALUES ($1,'Identity test',$2)", [address, randomUUID()]);
    }
    throw new Error('Expected alias conflict');
  }), {code: '23505', constraint: 'users_email_identity_v1'});
  console.log('PASS: concurrent signup, phone conflict, organization rollback and provider-specific aliases');
}
run().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
