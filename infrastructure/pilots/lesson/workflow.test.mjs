import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { lessonWorkflow, schema } from './workflow.mjs';

test('synthetic lesson survives replica replacement and duplicate tasks', async t => {
  const namespace = 'lesson_' + randomUUID().replaceAll('-','');
  const config = {host:'127.0.0.1', port:Number(process.env.LESSON_TEST_PORT || 5432),
    database:'nasven_db', user:'nasven_user', password:process.env.CI_PG_PASSWORD};
  if (!config.password) throw new Error('isolated PostgreSQL fixture required');
  const admin = new pg.Pool(config);
  const connect = () => new pg.Pool({...config,options:'-c search_path='+namespace});
  const first = connect(), second = connect();
  let closed = false;
  await admin.query('CREATE SCHEMA '+namespace);
  t.after(async () => {
    if (!closed) await first.end();
    await second.end();
    await admin.query('DROP SCHEMA '+namespace+' CASCADE');
    await admin.end();
  });
  await first.query(schema);
  const teacher = {tenant:randomUUID(),teacher:randomUUID()};
  const id = randomUUID();
  const notes = 'जल चक्र में वाष्पीकरण और वर्षा होती है।';
  const drafts = new Map(), objects = new Map();
  let calls = 0, lookups = 0, loseReply = false, loseUpload = false;
  const providers = {
    async quickML(text,key) {
      calls++;
      drafts.set(key,'सारांश — '+text);
      if (loseReply) throw new Error('timeout');
      return drafts.get(key);
    },
    async lookupDraft(key) { lookups++; return drafts.get(key); },
    async appSail(draft) { return 'पाठ\n'+draft; },
    async putIfAbsent(key,report) {
      if (!objects.has(key)) objects.set(key,report);
      if (loseUpload) throw new Error('lost upload acknowledgement');
    }
  };
  const a = lessonWorkflow(first,providers), b = lessonWorkflow(second,providers);
  await Promise.all([a.submit(teacher,id,notes),b.submit(teacher,id,notes)]);
  await assert.rejects(b.submit(teacher,id,'changed'),/reused/);
  await Promise.all([a.run(teacher,id),b.run(teacher,id)]);
  assert.equal(calls,1);
  await first.end();
  closed=true;
  const {draft,stage} = await b.read(teacher,id);
  assert.equal(stage,'approval');
  assert.equal(draft,'सारांश — '+notes);
  for (const outsider of [{...teacher,tenant:randomUUID()},{...teacher,teacher:randomUUID()}]) {
    await assert.rejects(b.read(outsider,id),/unavailable/);
    await assert.rejects(b.approve(outsider,id,draft),/unavailable/);
  }
  await assert.rejects(b.approve(teacher,id,'changed'),/mismatch/);
  await b.run(teacher,id);
  assert.equal(objects.size,0);
  await Promise.all([b.approve(teacher,id,draft),b.approve(teacher,id,draft)]);
  loseUpload=true;
  await assert.rejects(b.run(teacher,id),/lost upload/);
  loseUpload=false;
  const expire = key => second.query("UPDATE lessons SET expires=now() WHERE request_id=$1",[key]);
  await expire(id);
  await Promise.all([b.run(teacher,id),b.run(teacher,id)]);
  const done = await b.read(teacher,id);
  assert.equal(done.stage,'done');
  assert.equal(objects.get(done.report_key),'पाठ\n'+draft);
  assert.equal(objects.size,1);
  const retry = randomUUID();
  loseReply=true;
  await b.submit(teacher,retry,notes);
  await assert.rejects(b.run(teacher,retry),/timeout/);
  await expire(retry);
  await b.run(teacher,retry);
  assert.equal(calls,2);
  await Promise.all([b.reconcile(teacher,retry),b.reconcile(teacher,retry)]);
  assert.equal(lookups,1);
  assert.equal((await b.read(teacher,retry)).stage,'approval');
});
