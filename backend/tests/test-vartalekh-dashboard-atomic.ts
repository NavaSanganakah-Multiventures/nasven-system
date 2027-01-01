// Disposable GitHub-hosted PostgreSQL fixture, migrated through 0111.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { env } from '../services/core-api/src/core/config/env';
import { VartalekhProfileService } from '../services/core-api/src/modules/vartalekh/profile.service';

async function run() {
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
  assert.equal(env.NODE_ENV, 'test');
  assert.equal(env.USE_REAL_DB, true);
  assert.equal(env.RUNTIME, 'node-vps');
  assert.equal(env.DATABASE_URL, '');
  assert.equal(env.DB_HOST, '127.0.0.1');
  assert.equal(env.DB_PORT, 5432);
  assert.equal(env.DB_NAME, 'nasven_db');
  assert.equal(env.DB_USER, 'nasven_user');
  assert.ok(process.env.CI_PG_PASSWORD);
  assert.ok(env.DB_PASSWORD === process.env.CI_PG_PASSWORD, 'Expected disposable CI credential');
  const key = randomUUID().replaceAll('-', '').slice(0, 12);
  const privateName = 'private' + key;
  const aEmail = `${key}-a@example.invalid`;
  const bEmail = `${key}-b@example.invalid`;
  const cEmail = `${key}-c@example.invalid`;
  const [a, b, c] = await db.transaction(async q => {
    const ids: string[] = [];
    for (const email of [aEmail, bEmail, cEmail]) {
      const row = (await q("INSERT INTO users (email, full_name, password_hash) VALUES ($1, 'Before', $2) RETURNING id",
        [email, randomUUID()])).rows[0];
      ids.push(row.id);
    }
    await q('INSERT INTO account_usernames (user_id, username) VALUES ($1, $2)', [ids[0], privateName]);
    await q("INSERT INTO vartalekh_author_profiles (user_id, username, role) VALUES ($1, $2, 'Editor')",
      [ids[2], 'existing' + key]);
    return ids;
  });
  const snapshot = (id: string) => db.transaction(async q => ({
    user: (await q('SELECT full_name, email, updated_at FROM users WHERE id = $1', [id])).rows,
    profile: (await q('SELECT * FROM vartalekh_author_profiles WHERE user_id = $1', [id])).rows,
    username: (await q('SELECT username FROM account_usernames WHERE user_id = $1', [id])).rows,
  }));
  const ownerBefore = await snapshot(a);
  assert.equal(ownerBefore.profile.length, 0, 'Private claim must not have a public profile');
  for (const id of [b, c]) {
    const before = await snapshot(id);
    const failed = await VartalekhProfileService.updateDashboardUser(id,
      { name: 'Must rollback', email: key + '-failed@example.invalid', username: privateName });
    assert.deepEqual(failed, { ok: false, status: 409, message: 'Username already taken' });
    assert.deepEqual(await snapshot(id), before, 'All central and public changes must roll back');
    assert.deepEqual(await snapshot(a), ownerBefore, 'Private owner remains unchanged');
  }
  const beforeEmailClash = await snapshot(b);
  assert.deepEqual(await VartalekhProfileService.updateDashboardUser(b,
    { name: 'Must not change', email: aEmail, username: 'new' + key }),
  { ok: false, status: 409, message: 'Email already in use' });
  assert.deepEqual(await snapshot(b), beforeEmailClash);
  const success = await VartalekhProfileService.updateDashboardUser(b,
    { name: 'After', email: key + '-updated@example.invalid', username: 'new' + key });
  assert.equal(success.ok, true);
  const after = await snapshot(b);
  assert.equal(after.user[0].full_name, 'After');
  assert.equal(after.user[0].email, key + '-updated@example.invalid');
  assert.equal(after.profile[0].username, 'new' + key);
  assert.equal(after.username[0].username, 'new' + key);
  const rename = await VartalekhProfileService.updateDashboardUser(c, { username: 'renamed' + key });
  assert.equal(rename.ok, true);
  const renamed = await snapshot(c);
  assert.equal(renamed.profile[0].role, 'Editor', 'Username update must preserve role');
  assert.equal(renamed.username[0].username, 'renamed' + key);
  console.log('PASS: private-name conflict rollback (new/existing profile), email conflict, combined edit and role preservation');
}

run().catch(error => {
  console.error('Atomic dashboard account regression failed:', error instanceof Error ? error.message : 'unknown failure');
  process.exitCode = 1;
})
  .finally(() => db.close());
