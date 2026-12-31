/** Offline registry and protocol regression; never follow a callback redirect. */
import assert from 'node:assert/strict';
import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { OAuthClientService } from '../services/core-api/src/modules/auth/oauth-clients.service';

const clientId = 'nasven_pururupa_web';
const callback = 'https://pururupa.nasven.com/auth/callback';

async function run() {
  assert.equal(db.isMock, true, 'This test must run in mock-only mode');
  const client = await OAuthClientService.requireActive(clientId);
  assert.equal(client.name, 'Pururupa Web');
  assert.equal(client.is_public, true);
  assert.equal(client.client_secret_hash, null);
  assert.deepEqual(client.redirect_uris, [callback]);

  const base = {
    client_id: clientId, response_type: 'code', redirect_uri: callback,
    scope: 'openid profile email', state: 'fixture-state', prompt: 'none',
  };
  const authorize = (patch: Record<string, string> = {}) =>
    app.request('/api/v1/oauth/authorize?' + new URLSearchParams({ ...base, ...patch }));
  const location = (res: Response) => new URL(res.headers.get('location')!);

  const noPkce = await authorize();
  assert.equal(noPkce.status, 302);
  assert.equal(location(noPkce).origin + location(noPkce).pathname, callback);
  assert.equal(location(noPkce).searchParams.get('error'), 'pkce_required');

  const pkce = { code_challenge: 'a'.repeat(43), code_challenge_method: 'S256' };
  const valid = await authorize(pkce);
  assert.equal(valid.status, 302);
  assert.equal(location(valid).origin + location(valid).pathname, callback);
  assert.equal(location(valid).searchParams.get('error'), 'login_required');
  assert.equal(location(valid).searchParams.get('state'), 'fixture-state');
  const plain = await authorize({ ...pkce, code_challenge_method: 'plain' });
  assert.equal(location(plain).searchParams.get('error'), 'invalid_request');

  for (const redirect_uri of [
    'http://localhost:3000/auth/callback', 'http://127.0.0.1:3000/auth/callback',
    'http://pururupa.nasven.com/auth/callback', callback + '/', callback + '?next=other',
    'https://pururupa.nasven.com.example.org/auth/callback',
  ]) {
    const rejected = await authorize({ ...pkce, redirect_uri });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.headers.get('location'), null);
    assert.equal((await rejected.json()).error, 'invalid_redirect_uri');
  }

  const token = await app.request('/api/v1/oauth/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code', code: 'fixture-code', client_id: clientId,
      redirect_uri: callback, client_secret: 'synthetic-value', code_verifier: 'a'.repeat(43),
    }),
  });
  assert.equal(token.status, 401);
  assert.equal((await token.json()).error, 'invalid_client');
  console.log('Pururupa public OIDC registry, HTTPS exact redirect and PKCE: PASS');
}
run().catch(err => { console.error(err); process.exitCode = 1; });
