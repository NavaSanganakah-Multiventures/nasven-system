import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { app } from '../services/core-api/src/index';
import { setBindings } from '../services/core-api/src/core/runtime/bindings';

async function test() {
  const original = globalThis.fetch;
  const settings = {TURNSTILE_SITE_KEY: randomUUID(), TURNSTILE_SECRET_KEY: randomUUID(),
    TURNSTILE_HOSTNAMES: 'account.example.org'};
  const send = (path: string, token: unknown) => app.request('/api/v2/auth/' + path, {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({turnstileToken:token}),
  });
  const config = () => app.request('/api/v2/auth/registration-config');
  const valid = {success:true, hostname:'account.example.org', action:'register'};
  try {
    setBindings({...settings, TURNSTILE_SECRET_KEY:''});
    assert.equal((await config()).status, 503);
    assert.equal((await send('register','test')).status, 503);
    setBindings(settings);
    assert.deepEqual(await (await config()).json(), {success:true,data:{siteKey:settings.TURNSTILE_SITE_KEY}});
    let calls = 0;
    globalThis.fetch = async () => { calls++; throw new Error('offline'); };
    for (const route of ['register','signup','student/register','register-org']) {
      for (const token of [undefined, '', 3, 'a'.repeat(2049)]) assert.equal((await send(route,token)).status,403);
    }
    assert.equal(calls,0);
    assert.equal((await send('register','test')).status,503);
    for (const data of [{...valid,success:false},{...valid,hostname:'untrusted.example.org'},{...valid,action:'other'}]) {
      globalThis.fetch = async () => Response.json(data);
      assert.equal((await send('register','test')).status,403);
    }
    globalThis.fetch = async () => new Response('', {status:502});
    assert.equal((await send('register','test')).status,503);
    for (const route of ['signup','student/register','register-org']) {
      let verified = 0;
      globalThis.fetch = async () => { verified++; return Response.json(valid); };
      assert.equal((await send(route,randomUUID())).status,400,route);
      assert.equal(verified,1);
    }
    let used = false;
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
      assert.equal((init?.body as URLSearchParams).get('secret'),settings.TURNSTILE_SECRET_KEY);
      if (used) return Response.json({success:false});
      used = true;
      return Response.json(valid);
    };
    // A valid token reaches normal field validation. It is checked again on retry.
    assert.equal((await send('register','test')).status,400);
    assert.equal((await send('register','test')).status,403);
    assert.equal((await app.request('/api/v1/auth/register',{method:'POST',body:'{}'})).status,400);
    console.log('PASS: config, all four registration routes, siteverify errors, hostname, action, replay and v1');
  } finally {
    globalThis.fetch = original;
    setBindings(undefined);
  }
}
test().then(() => process.exit(0), err => {console.error(err);process.exit(1);});
