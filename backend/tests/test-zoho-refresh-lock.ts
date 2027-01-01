import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { withZohoRefreshLock, type RefreshTransaction } from '../services/core-api/src/modules/cowork/cowork-zoho-refresh-lock';

test('busy grant fails without starting provider work; lock key has no credential', async () => {
  let calls = 0, attempts = 0;
  const busy: RefreshTransaction = async work => work(async (sql, params) => {
    attempts++;
    assert.match(sql, /pg_try_advisory_xact_lock/);
    assert.deepEqual(params, ['nasven:cowork:zoho-refresh:synthetic-id']);
    return { rows: [{ acquired: false }], rowCount:1, command:'SELECT' };
  });
  await assert.rejects(withZohoRefreshLock(busy, 'synthetic-id', async () => { calls++; }, 0),
    { code: 'CONNECTOR_UPSTREAM_ERROR', status: 503 });
  assert.equal(attempts,1);
  assert.equal(calls,0);
});

test('successful lock executes work once and propagates errors without retry', async () => {
  let calls=0;
  const acquired: RefreshTransaction = async work => work(async () =>
    ({rows:[{acquired:true}],rowCount:1,command:'SELECT'}));
  assert.equal(await withZohoRefreshLock(acquired,'synthetic',async()=>{calls++;return 'result';}),'result');
  await assert.rejects(withZohoRefreshLock(acquired,'synthetic',async()=>{
    calls++;throw new Error('synthetic provider rejection');
  }),/synthetic provider rejection/);
  assert.equal(calls,2);
});

test('expired budget during database acquisition never starts provider work', async () => {
  let calls=0;
  const delayed: RefreshTransaction = async work => {
    await new Promise(resolve => setTimeout(resolve, 15));
    return work(async () => ({rows:[{acquired:true}],rowCount:1,command:'SELECT'}));
  };
  await assert.rejects(withZohoRefreshLock(delayed,'synthetic',async()=>{calls++;},1),
    {code:'CONNECTOR_UPSTREAM_ERROR',status:503});
  assert.equal(calls,0);
  // Zero retains one explicit nonblocking acquisition attempt.
  assert.equal(await withZohoRefreshLock(delayed,'synthetic',async()=>42,0),42);
});

test('independent PostgreSQL pools serialize one synthetic refresh, re-read generation and release on rollback',
  {skip:process.env.USE_REAL_DB !== 'true'}, async t => {
  assert.equal(process.env.PGHOST,'127.0.0.1','isolated fixture required');
  assert.equal(process.env.PGDATABASE,'nasven_db');
  const {default:pg}=await import('pg');
  const config={host:'127.0.0.1',port:Number(process.env.PGPORT||5432),
    database:'nasven_db',user:'nasven_user',password:process.env.PGPASSWORD};
  assert.ok(config.password,'isolated fixture required');
  const a=new pg.Pool(config),b=new pg.Pool(config);
  const table='zoho_refresh_ci_'+randomUUID().replaceAll('-','');
  const grant=randomUUID();
  // Cleanup failures are reported separately from the test body; both pools close.
  t.after(async () => {
    try { await a.query('DROP TABLE IF EXISTS '+table); }
    finally { await Promise.all([a.end(),b.end()]); }
  });
  const transaction=(pool:InstanceType<typeof pg.Pool>):RefreshTransaction => async work=>{
    const client=await pool.connect();
    try {
      await client.query('BEGIN');
      const value=await work(async(sql,params)=> {
        const result=await client.query(sql,params);
        return {rows:result.rows,rowCount:result.rowCount??0,command:result.command};
      });
      await client.query('COMMIT');
      return value;
    } catch(error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {client.release();}
  };
  let release!:()=>void,started!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  const entering=new Promise<void>(resolve=>{started=resolve;});
  let calls=0;
  let first: Promise<number> | undefined;
  try {
    await a.query('CREATE TABLE '+table+' (generation integer)');
    await a.query('INSERT INTO '+table+' VALUES (0)');
    first=withZohoRefreshLock(transaction(a),grant,async q=>{
      calls++;started();await gate;
      await q('UPDATE '+table+' SET generation=1');
      return 1;
    });
    await Promise.race([entering,first.then(()=>{throw new Error('lock work ended before entering');})]);
    try {
      await assert.rejects(withZohoRefreshLock(transaction(b),grant,async()=>{calls++;},0),
        {code:'CONNECTOR_UPSTREAM_ERROR'});
      assert.equal(await withZohoRefreshLock(transaction(b),randomUUID(),async()=>42),42);
    } finally {release();}
    const second=withZohoRefreshLock(transaction(b),grant,async q=>{
      const value=(await q('SELECT generation FROM '+table)).rows[0].generation;
      if(value===0) calls++;
      return value;
    });
    assert.deepEqual(await Promise.all([first,second]),[1,1]);
    assert.equal(calls,1);
    await assert.rejects(withZohoRefreshLock(transaction(a),grant,async()=>{
      throw new Error('synthetic rollback');
    }),/synthetic rollback/);
    assert.equal(await withZohoRefreshLock(transaction(b),grant,async()=>9),9);
  } finally {
    release();
    await first?.catch(()=>undefined);
  }
});
