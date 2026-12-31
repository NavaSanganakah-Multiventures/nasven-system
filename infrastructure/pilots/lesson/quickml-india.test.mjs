import test from 'node:test';
import assert from 'node:assert/strict';
import {quickMLIndia} from './quickml-india.mjs';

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
    assert.ok(!body.prompt.includes('private-operation-id'));
    return Response.json(response());
  }}));
  assert.equal(await adapter.quickML('काल्पनिक पाठ','private-operation-id'),'पाठ का सार');
  assert.equal(calls,1);
  await assert.rejects(adapter.lookupDraft('private-operation-id'),/manual reconciliation/);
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
  ]) assert.throws(()=>quickMLIndia(config({endpoint:value})),/invalid QuickML India/);
  assert.throws(()=>quickMLIndia(config({enabled:false})),/disabled/);
  assert.throws(()=>quickMLIndia(config({orgId:'a\nb'})),/configuration/);
  assert.throws(()=>quickMLIndia(config({timeoutMs:120000})),/configuration/);
});

test('invalid notes or token cannot cause transport call',async()=>{
  let calls=0;
  const adapter=quickMLIndia(config({getAccessToken:async()=> 'bad\nheader',transport:async()=>{calls++;}}));
  for(const notes of ['', ' ', 'x'.repeat(8001), {}]) await assert.rejects(adapter.quickML(notes),/invalid lesson/);
  await assert.rejects(adapter.quickML('lesson'),/unconfirmed/);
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
    await assert.rejects(adapter.quickML('lesson'),{message:'QuickML draft outcome unconfirmed'});
    assert.equal(calls,1);
    await assert.rejects(adapter.lookupDraft('key'),/manual reconciliation/);
    assert.equal(calls,1);
  }
});

test('deadline covers token and transport; late token does not start paid call',async()=>{
  let calls=0, release;
  const lateToken=new Promise(resolve=>{release=resolve;});
  const adapter=quickMLIndia(config({timeoutMs:15,getAccessToken:()=>lateToken,transport:async()=>{calls++;}}));
  await assert.rejects(adapter.quickML('lesson'),/unconfirmed/);
  release('synthetic-token');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,0);
  let signal;
  const hanging=quickMLIndia(config({timeoutMs:15,transport:async(_,init)=>{
    signal=init.signal;
    return new Promise(()=>{});
  }}));
  await assert.rejects(hanging.quickML('lesson'),/unconfirmed/);
  assert.equal(signal.aborted,true);
});
