import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {lessonWorkflow,schema} from './workflow.mjs';

const actor = {tenant:'abcdef01-1234-4567-89ab-abcdef012345',
  teacher:'abcdef02-1234-4567-89ab-abcdef012345'};
const id='abcdef03-1234-4567-89ab-abcdef012345';
const upper={tenant:actor.tenant.toUpperCase(),teacher:actor.teacher.toUpperCase()};
const key=[actor.tenant,actor.teacher,id].join('/');

test('canonicalize all SQL identity parameters before deriving operation keys',async()=>{
  const queries=[];
  const workflow=lessonWorkflow({query:async(_,params)=>{
    queries.push(params);
    return {rowCount:1,rows:[{stage:'waiting'}]};
  }},{});
  await workflow.read(upper,id.toUpperCase());
  assert.deepEqual(queries,[[actor.tenant,actor.teacher,id]]);
  for(const invalid of [null,'',id.replaceAll('-',''),id+'\n','../other']) {
    await assert.rejects(workflow.read(actor,invalid),/invalid lesson identity/);
  }
  assert.equal(queries.length,1);
});

test('PostgreSQL: equivalent UUID spelling cannot repeat inference or create another object',{
  skip:!process.env.CI_PG_PASSWORD
},async()=>{
  const {default:pg}=await import('pg');
  const namespace='lesson_key_'+randomUUID().replaceAll('-','');
  const config={host:'127.0.0.1',port:Number(process.env.LESSON_TEST_PORT||5432),
    database:'nasven_db',user:'nasven_user',password:process.env.CI_PG_PASSWORD};
  const admin=new pg.Pool(config);
  const first=new pg.Pool({...config,options:'-c search_path='+namespace});
  const second=new pg.Pool({...config,options:'-c search_path='+namespace});
  try {
    await admin.query('CREATE SCHEMA '+namespace);
    await first.query(schema);
    const drafts=new Map(),objects=new Map();
    let calls=0,loseUpload=true;
    const providers={
      async quickML(notes,operation){
        calls++;
        drafts.set(operation,'सार — '+notes);
        throw new Error('lost inference response');
      },
      async lookupDraft(operation){return drafts.get(operation);},
      async appSail(draft){return 'पाठ\n'+draft;},
      async putIfAbsent(object,report){
        if(!objects.has(object)) objects.set(object,report);
        if(loseUpload) throw new Error('lost export acknowledgement');
      }
    };
    const a=lessonWorkflow(first,providers),b=lessonWorkflow(second,providers);
    await a.submit(upper,id.toUpperCase(),'काल्पनिक पाठ');
    await assert.rejects(a.run(upper,id.toUpperCase()),/lost inference/);
    const expire=()=>first.query('UPDATE lessons SET expires=now() WHERE request_id=$1',[id]);
    await expire();
    await b.run(actor,id);
    const saved=await b.reconcile(actor,id);
    assert.equal(saved.stage,'approval');
    assert.equal(calls,1);
    assert.deepEqual([...drafts.keys()],[key]);
    await b.approve(actor,id,saved.draft);
    await assert.rejects(a.run(upper,id.toUpperCase()),/lost export/);
    await expire();
    loseUpload=false;
    const done=await b.run(actor,id);
    assert.equal(done.stage,'done');
    assert.equal(done.report_key,key+'/lesson.txt');
    assert.deepEqual([...objects.keys()],[key+'/lesson.txt']);
  }finally{
    await first.end();
    await second.end();
    await admin.query('DROP SCHEMA IF EXISTS '+namespace+' CASCADE');
    await admin.end();
  }
});
