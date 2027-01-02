import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { finalizeWorkerCallback, type CallbackTransaction } from '../services/core-api/src/modules/jobs/jobs.callback';
import { claimJob } from '../services/core-api/src/modules/jobs/jobs.claim';

const CLAIM = 'c'.repeat(64);
const SHA = 'd'.repeat(64);
const success = (jobId: string, attempt = 1) => ({
  jobId, status: 'COMPLETED' as const, outputFileId: null, errorMessage: null, claimToken: CLAIM, attempt,
  result: { file_name: `invoice_I1_${jobId}_a${attempt}.pdf`, file_size: 12, sha256: SHA,
    storage_key: `private/invoices/invoice_I1_${jobId}_a${attempt}.pdf` },
});

test('missing or completed job never registers output or writes another result', async () => {
  let calls = 0;
  let row: Record<string, unknown> | undefined;
  const transaction: CallbackTransaction = async work => work(async sql => {
    calls++;
    assert.match(sql, /SELECT \* FROM system_jobs.*FOR UPDATE/);
    return { rows: row ? [row] : [], rowCount: row ? 1 : 0, command: 'SELECT' };
  });
  assert.equal(await finalizeWorkerCallback(transaction, success('missing')), null);
  row = { id: 'done', job_type: 'PDF_REPORT', status: 'COMPLETED', result: { fixture: true },
    claim_token: CLAIM, attempt: 1, output_sha256: SHA };
  assert.deepEqual(await finalizeWorkerCallback(transaction, success('done')), row);
  assert.deepEqual(await finalizeWorkerCallback(transaction, { ...success('done'), status: 'FAILED' }), row);
  assert.equal(calls, 3);
});

test('two PostgreSQL sessions publish once, preserve completion and rollback partial registration',
  { skip: process.env.USE_REAL_DB !== 'true' }, async t => {
  assert.equal(process.env.PGHOST, '127.0.0.1');
  assert.equal(process.env.PGDATABASE, 'nasven_db');
  assert.ok(process.env.PGPASSWORD);
  const { default: pg } = await import('pg');
  const config = { host: '127.0.0.1', port: Number(process.env.PGPORT || 5432),
    database: 'nasven_db', user: 'nasven_user', password: process.env.PGPASSWORD, connectionTimeoutMillis: 3000 };
  const a = new pg.Pool(config), b = new pg.Pool(config);
  const schema = 'callback_ci_' + randomUUID().replaceAll('-', '');
  t.after(async () => {
    try { await a.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE'); }
    finally { await Promise.all([a.end(), b.end()]); }
  });
  await a.query('CREATE SCHEMA ' + schema);
  const trans = (pool: InstanceType<typeof pg.Pool>): CallbackTransaction => async work => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL search_path TO ' + schema + ', pg_catalog');
      const value = await work(async (sql, params) => {
        const r = await client.query(sql, params);
        return { rows: r.rows, rowCount: r.rowCount ?? 0, command: r.command };
      });
      await client.query('COMMIT');
      return value;
    } catch (err) { await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
  };
  const first = trans(a), second = trans(b);
  const org = randomUUID(), otherOrg = randomUUID(), user = randomUUID(), outsider = randomUUID();
  const job = randomUUID(), rollback = randomUUID(), cross = randomUUID();
  await first(async q => {
    await q(`CREATE TABLE system_jobs (id uuid PRIMARY KEY, org_id uuid, job_type text, payload jsonb, status text,
      result jsonb, output_file_id uuid, error_message text CHECK(error_message != 'synthetic failure'),
      claim_token text, lease_expires_at timestamptz, attempt int NOT NULL DEFAULT 0,
      output_sha256 char(64), output_size bigint, updated_at timestamptz,
      entitlement_source varchar(20), entitlement_order_id uuid, entitlement_returned_at timestamptz)`);
    await q('CREATE TABLE organization_members(org_id uuid,user_id uuid)');
    await q('CREATE TABLE users(id uuid PRIMARY KEY)');
    await q('INSERT INTO users VALUES ($1),($2)', [user,outsider]);
    await q(`CREATE TABLE media_files (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), org_id uuid,
      uploaded_by uuid,file_name text,file_size int,mime_type text,storage_driver text, storage_key text, is_public boolean)`);
    await q('INSERT INTO organization_members VALUES ($1,$2),($3,$4)', [org,user,otherOrg,outsider]);
    for (const id of [job,rollback,cross]) {
      await q("INSERT INTO system_jobs(id,org_id,job_type,payload,status,claim_token,attempt) VALUES ($1,$2,'PDF_REPORT',$3,'PENDING',$4,1)",
        [id,org,JSON.stringify({ownerUserId: outsider}),CLAIM]);
    }
  });
  assert.equal(await finalizeWorkerCallback(first, success(randomUUID())), null);
  // Two sessions race to claim one job: exactly one wins, the other sees the live lease.
  const racing = randomUUID();
  await first(q => q("INSERT INTO system_jobs(id,org_id,job_type,payload,status) VALUES ($1,$2,'PDF_REPORT','{}','PENDING')", [racing, org]));
  const claims = await Promise.all([first(q => claimJob(q, racing)), second(q => claimJob(q, racing))]);
  assert.deepEqual(claims.map(c => c.state).sort(), ['CLAIMED', 'LEASE_HELD']);
  assert.equal((await first(q => q('SELECT attempt FROM system_jobs WHERE id=$1', [racing]))).rows[0].attempt, 1);
  const [one,two] = await Promise.all([finalizeWorkerCallback(first,success(job)),finalizeWorkerCallback(second,success(job))]);
  assert.equal(one.output_file_id,two.output_file_id);
  assert.equal(one.output_sha256?.trim(), SHA);
  assert.ok(one.output_file_id);
  assert.deepEqual(await finalizeWorkerCallback(first,{...success(job),status:'FAILED', errorMessage:'late'}),one);
  await assert.rejects(finalizeWorkerCallback(second,{...success(rollback),errorMessage:'synthetic failure'}),/check constraint/);
  await first(async q => {
    const media = (await q('SELECT * FROM media_files')).rows;
    assert.equal(media.length,1);
    assert.equal(media[0].org_id,org);
    // The owner is an existing user who is not a member of the job's org (superadmin / astrology-auth shape).
    assert.equal(media[0].uploaded_by,outsider);
    assert.equal((await q('SELECT status FROM system_jobs WHERE id=$1',[rollback])).rows[0].status,'PENDING');
    await q("UPDATE system_jobs SET status='FAILED' WHERE id=$1",[rollback]);
    await q('UPDATE system_jobs SET org_id=$1 WHERE id=$2',[otherOrg,cross]);
  });
  await assert.rejects(finalizeWorkerCallback(first,{...success(cross),outputFileId:one.output_file_id}),/not found in job organization/);
  assert.equal((await finalizeWorkerCallback(second,success(rollback))).status,'COMPLETED');
  assert.equal((await first(q=>q('SELECT count(*)::int AS count FROM media_files'))).rows[0].count,2);
});
