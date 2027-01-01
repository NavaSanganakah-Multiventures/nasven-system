import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {quickMLIndia} from './quickml-india.mjs';

const key = [randomUUID(),randomUUID(),randomUUID()].join('/');
const response = () => ({data:[{data:'पाठ का सार'}], model:'crm-di-glm47b_30b_it'});
const endpoint = 'https://api.catalyst.zoho.in/quickml/v1/project/123/example/endpoints/predict';
const config = (overrides={}) => ({
  enabled:true, endpoint, orgId:'123', getAccessToken:async()=> 'synthetic-token',
  transport:async()=>Response.json(response()), ...overrides,
});

test('single-shot request uses India only, sends only prompt and never operation IDs', async () => {
  let calls=0;
  const adapter=quickMLIndia(config({transport:async (url, init)=>{
    calls++;
    assert.equal(url,endpoint);
    assert.equal(init.method,'POST');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Zoho-oauthtoken synthetic-token');
    assert.equal(init.headers['CATALYST-ORG'],'123');
    const body=JSON.parse(init.body);
    assert.deepEqual(Object.keys(body),['prompt']);
    assert.match(body.prompt,/काल्पनिक/);
    assert.ok(!body.prompt.includes(key));
    return Response.json(response());
  }}));
  assert.equal(await adapter.quickML('काल्पनिक पाठ',key),'पाठ का सार');
  assert.equal(calls,1);
  await assert.rejects(adapter.lookupDraft(key),/manual reconciliation/);
  assert.equal(calls,1);
});

test('reject disabled, cross-region, credential-bearing or non-inference URLs before auth',()=>{
  for(const value of [
    'https://api.catalyst.zoho.com/quickml/v1/project/123/endpoints/predict',
    'http://api.catalyst.zoho.in/quickml/v1/project/123/endpoints/predict',
    'https://api.catalyst.zoho.in.evil.test/quickml/v1/project/123/endpoints/predict',
    'https://user:pass@api.catalyst.zoho.in/quickml/v1/project/123/endpoints/predict',
    'https://api.catalyst.zoho.in/baas/v1/project/123',
    endpoint+'#fragment',
    endpoint+'?foo=bar', endpoint+'?', endpoint+'#',
  ]) assert.throws(()=>quickMLIndia(config({endpoint:value})),/invalid QuickML India/);
  assert.throws(()=>quickMLIndia(config({enabled:false})),/disabled/);
  assert.throws(()=>quickMLIndia(config({orgId:'a\nb'})),/configuration/);
  assert.throws(()=>quickMLIndia(config({timeoutMs:120000})),/configuration/);
});

test('invalid notes or token cannot cause transport call',async()=>{
  let calls=0;
  const adapter=quickMLIndia(config({getAccessToken:async()=> 'bad\nheader',transport:async()=>{calls++;}}));
  for(const notes of ['', ' ', 'x'.repeat(8001), {}]) await assert.rejects(adapter.quickML(notes,key),/invalid lesson/);
  await assert.rejects(adapter.quickML('lesson',key),/access token invalid/);
  for (const invalid of ['', ' ', 'x'.repeat(513), 'bad\nkey', null]) {
    await assert.rejects(adapter.quickML('lesson',invalid),/operation key/);
    await assert.rejects(adapter.lookupDraft(invalid),/operation key/);
  }
  assert.equal(calls,0);
});

test('ambiguous response, unexpected model, tool call and oversized body fail closed without retry',async()=>{
  for(const scenario of [
    ()=>new Response('private upstream error',{status:429}),
    ()=>new Response('private redirect',{status:302}),
    ()=>new Response('not json'),
    ()=>Response.json({...response(),model:'unexpected'}),
    ()=>Response.json({...response(),tool_calls:[{}]}),
    ()=>Response.json({...response(),conversation_id:'other-thread'}),
    ()=>Response.json({...response(),data:[{data:''}]}),
    ()=>Response.json({...response(),data:[{data:'x'.repeat(16001)}]}),
    ()=>new Response('x'.repeat(65537)),
    ()=>{throw new Error('private token or notes');},
  ]){
    let calls=0;
    const adapter=quickMLIndia(config({transport:async()=>{calls++;return scenario();}}));
    await assert.rejects(adapter.quickML('lesson',key),{message:'QuickML draft outcome unconfirmed'});
    assert.equal(calls,1);
    await assert.rejects(adapter.lookupDraft(key),/manual reconciliation/);
    assert.equal(calls,1);
  }
});

test('strict REST text shape accepts documented usage but rejects extension fields', async()=> {
  const usage={prompt_tokens:11,total_tokens:190,completion_tokens:179,prompt_tokens_details:null};
  const adapter=quickMLIndia(config({transport:async()=>Response.json({...response(),usage})}));
  assert.equal(await adapter.quickML('lesson',key),'पाठ का सार');
  for(const payload of [
    {...response(),unexpected:true},
    {...response(),data:[{data:'valid',unexpected:true}]},
    {...response(),data:[{data:'valid',tool_calls:[]}]},
    {...response(),usage:{...usage,unexpected:true}},
    {...response(),usage:{...usage,prompt_tokens:-1}},
    {...response(),usage:{...usage,total_tokens:'190'}},
    {...response(),usage:{...usage,prompt_tokens_details:{unexpected:true}}},
    {...response(),usage:null},
    {...response(),data:[{data:'valid'}, {data:'another'}]},
    [response()],
  ]) {
    let calls=0;
    const invalid=quickMLIndia(config({transport:async()=>{calls++;return Response.json(payload);}}));
    await assert.rejects(invalid.quickML('lesson',key),/unconfirmed/);
    assert.equal(calls,1);
  }
});

test('deadline covers token and transport; late token does not start paid call',async()=>{
  let calls=0, release;
  const lateToken=new Promise(resolve=>{release=resolve;});
  const adapter=quickMLIndia(config({timeoutMs:15,getAccessToken:()=>lateToken,transport:async()=>{calls++;}}));
  await assert.rejects(adapter.quickML('lesson',key),/access token acquisition timed out/);
  release('synthetic-token');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,0);
  let signal;
  const hanging=quickMLIndia(config({timeoutMs:15,transport:async(_,init)=>{
    signal=init.signal;
    return new Promise(()=>{});
  }}));
  await assert.rejects(hanging.quickML('lesson',key),/unconfirmed/);
  assert.equal(signal.aborted,true);
});

test('known HTTP rejection and token failures are diagnosable but never retried',async()=>{
  for(const status of [400,401,403,404,405,422]){
    let calls=0;
    const adapter=quickMLIndia(config({getAccessToken:async()=> 'abc+/==',transport:async(_,init)=>{
      calls++;
      assert.equal(init.headers.Authorization,'Zoho-oauthtoken abc+/==');
      return new Response('private body',{status});
    }}));
    await assert.rejects(adapter.quickML('lesson',key),{message:'QuickML request rejected (HTTP '+status+')'});
    assert.equal(calls,1);
    await assert.rejects(adapter.lookupDraft(key),/manual reconciliation/);
    assert.equal(calls,1);
  }
  let calls=0;
  const adapter=quickMLIndia(config({getAccessToken:async()=>{throw new Error('private token details');},transport:async()=>{calls++;}}));
  await assert.rejects(adapter.quickML('lesson',key),{message:'QuickML access token unavailable'});
  assert.equal(calls,0);
});

test('opaque operation key format does not bind the adapter to three UUIDs',async()=>{
  const opaque='future-operation:lesson-42';
  const adapter=quickMLIndia(config({transport:async(_,init)=>{
    assert.ok(!init.body.includes(opaque));
    return Response.json(response());
  }}));
  assert.equal(await adapter.quickML('lesson',opaque),'पाठ का सार');
  await assert.rejects(adapter.lookupDraft(opaque),/manual reconciliation/);
});
