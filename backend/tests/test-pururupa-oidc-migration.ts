/** PostgreSQL fixture: actual migration SQL, exact replay and collision safety. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const clientId = 'nasven_pururupa_web';
const expected = {
  client_id: clientId, name: 'Pururupa Web', redirect_uris: ['https://pururupa.nasven.com/auth/callback'],
  is_public: true, is_active: true, no_secret: true,
};
const sql = fs.readFileSync(path.resolve('backend/shared/database/migrations/0109_pururupa_oidc_client.sql'), 'utf8');

/** Only temporary tables are written; never modify the applied client row. */
export async function verifySeedFixtures(client: Client) {
  const identity = (table: 'public.oauth_clients' | 'pg_temp.oauth_clients') => client.query(
    `SELECT client_id, name, redirect_uris, is_public, is_active, client_secret_hash IS NULL AS no_secret
     FROM ${table} WHERE client_id = $1`, [clientId],
  );
  assert.deepEqual((await identity('public.oauth_clients')).rows, [expected], 'Applied migration registered exact identity');

  await client.query('BEGIN');
  try {
    await client.query('CREATE TEMP TABLE oauth_clients (LIKE public.oauth_clients INCLUDING ALL) ON COMMIT DROP');
    await client.query(sql);
    const rows = () => client.query('SELECT * FROM pg_temp.oauth_clients ORDER BY client_id');
    assert.deepEqual((await identity('pg_temp.oauth_clients')).rows, [expected]);
    const initial = (await rows()).rows;
    await client.query(sql);
    assert.deepEqual((await rows()).rows, initial, 'Identical replay leaves row ID and timestamps unchanged');

    for (const change of [
      "name = 'different fixture'",
      "redirect_uris = ARRAY['https://example.org/auth/callback']",
      "redirect_uris = array_append(redirect_uris, 'http://localhost:3000/auth/callback')",
      "client_secret_hash = 'synthetic-fixture'",
      'is_public = FALSE',
      'is_active = FALSE',
    ]) {
      await client.query('SAVEPOINT fixture');
      await client.query(`UPDATE pg_temp.oauth_clients SET ${change} WHERE client_id = $1`, [clientId]);
      const conflict = (await rows()).rows;
      await client.query('SAVEPOINT attempt');
      await assert.rejects(client.query(sql), /Pururupa OIDC client ID conflicts/);
      await client.query('ROLLBACK TO SAVEPOINT attempt');
      assert.deepEqual((await rows()).rows, conflict, 'Conflicting client never overwritten or reactivated');
      await client.query('ROLLBACK TO SAVEPOINT fixture');
    }
    assert.deepEqual((await rows()).rows, initial);
  } finally {
    await client.query('ROLLBACK');
  }
  assert.deepEqual((await identity('public.oauth_clients')).rows, [expected]);
  console.log('Actual Pururupa migration: exact seed, idempotent replay, 6 collision fixtures preserved: PASS');
}

async function runCi() {
  // Only the existing disposable GitHub-hosted PostgreSQL fixture is allowed.
  assert.equal(process.env.GITHUB_ACTIONS, 'true');
  assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
  assert.ok(process.env.CI_PG_PASSWORD, 'Missing disposable CI database password');
  const client = new Client({
    host: '127.0.0.1', port: 5432, database: 'nasven_db', user: 'nasven_user',
    password: process.env.CI_PG_PASSWORD,
  });
  await client.connect();
  try { await verifySeedFixtures(client); }
  finally { await client.end(); }
}
if (require.main === module) runCi().catch(err => { console.error(err.message); process.exitCode = 1; });
