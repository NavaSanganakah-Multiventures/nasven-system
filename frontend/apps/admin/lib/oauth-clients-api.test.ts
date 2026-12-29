import assert from 'node:assert/strict';
import { test } from 'node:test';
import { oauthClientsApi, parseOAuthClient, OAuthClientValidationError } from './oauth-clients-api';

const input = { name: 'Fixture app', redirectUris: ['https://example.test/callback'], isPublic: false };
const fixtureId = 'fixture-client';
const fixtureValue = 'synthetic-one-time-value';

test('validation matches existing registration constraints', () => {
  assert.deepEqual(parseOAuthClient(' Fixture app ', ' https://example.test/callback\n\n', false), input);
  assert.deepEqual(parseOAuthClient('Dev', 'http://localhost:3100/callback\r\nhttp://[::1]:3100/callback', true),
    { name: 'Dev', redirectUris: ['http://localhost:3100/callback', 'http://[::1]:3100/callback'], isPublic: true });
  for (const uri of ['', 'relative', 'http://example.test/callback', 'https://example.test/callback#hash',
    'https://example.test/' + 'x'.repeat(512), Array(11).fill('https://example.test/callback').join('\n')]) {
    assert.throws(() => parseOAuthClient('Fixture', uri, false), err => err instanceof OAuthClientValidationError && err.field === 'redirects');
  }
  assert.deepEqual(parseOAuthClient('Fixture app', [' https://example.test/callback '], false), input);
  assert.throws(() => parseOAuthClient('Fixture', ['https://example.test/callback', ''], false),
    err => err instanceof OAuthClientValidationError && err.field === 'redirects' && err.rowIndex === 1);
  assert.throws(() => parseOAuthClient('Fixture', ['https://example.test/callback', 'http://bad.test'], false),
    err => err instanceof OAuthClientValidationError && err.rowIndex === 1);
  assert.throws(() => parseOAuthClient('a', input.redirectUris[0], false), err => err instanceof OAuthClientValidationError && err.field === 'name');
});

test('actual API client uses admin bearer requests, no-store, and only returns one-time secret on create', async () => {
  const original = globalThis.fetch;
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  const registration = { ...input, clientId: fixtureId, clientSecret: fixtureValue };
  const row = { client_id: fixtureId, name: input.name, redirect_uris: input.redirectUris,
    is_public: false, is_active: true, created_at: '2000-01-01' };
  globalThis.fetch = async (path, init) => {
    calls.push({ path: String(path), init });
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      return Response.json({ success: true, data: { ...registration, isPublic: body.isPublic,
        clientSecret: body.isPublic ? null : fixtureValue } }, { status: 201 });
    }
    if (init?.method === 'DELETE') return Response.json({ success: true, data: { clientId: fixtureId, deactivated: true } });
    return Response.json({ success: true, data: { clients: [{ ...row, redirect_uris: [...row.redirect_uris, ...row.redirect_uris], clientSecret: fixtureValue, client_secret_hash: 'fixture-digest' }] } });
  };
  try {
    assert.deepEqual(await oauthClientsApi.list('fixture-bearer'), [row]);
    assert.deepEqual(await oauthClientsApi.create('fixture-bearer', input), registration);
    assert.equal((await oauthClientsApi.create('fixture-bearer', { ...input, isPublic: true })).clientSecret, null);
    await oauthClientsApi.deactivate('fixture-bearer', 'fixture/id');
    assert.deepEqual(calls.map(call => [call.path, call.init?.method ?? 'GET']),
      [['/api/v1/admin/auth/oauth/clients', 'GET'], ['/api/v1/admin/auth/oauth/clients', 'POST'],
       ['/api/v1/admin/auth/oauth/clients', 'POST'], ['/api/v1/admin/auth/oauth/clients/fixture%2Fid', 'DELETE']]);
    assert.equal(calls[1].init?.body, JSON.stringify(input));
    for (const call of calls) {
      assert.equal(new Headers(call.init?.headers).get('authorization'), 'Bearer fixture-bearer');
      assert.equal(call.init?.cache, 'no-store');
    }
  } finally { globalThis.fetch = original; }
});

test('rejected and incomplete create responses cannot expose arbitrary error contents or trigger retry', async () => {
  const original = globalThis.fetch;
  let requests = 0;
  try {
    globalThis.fetch = async () => {
      requests++;
      return Response.json({ success: false, error: { code: 'SUPERADMIN_ONLY', message: fixtureValue } }, { status: 403 });
    };
    await assert.rejects(oauthClientsApi.create('fixture-bearer', input), err =>
      err instanceof Error && err.message.includes('सुपरएडमिन') && !err.message.includes(fixtureValue));
    assert.equal(requests, 1);
    for (const [code, field] of [['invalid_request', 'name'], ['invalid_redirect_uri', 'redirects']]) {
      globalThis.fetch = async () => Response.json({ success: false, error: { code, message: fixtureValue } }, { status: 400 });
      await assert.rejects(oauthClientsApi.create('fixture-bearer', input), err =>
        err instanceof OAuthClientValidationError && err.field === field && !err.message.includes(fixtureValue));
    }
    globalThis.fetch = async () => Response.json({ success: true, data: { ...input, clientId: fixtureId, clientSecret: null } });
    await assert.rejects(oauthClientsApi.create('fixture-bearer', input), /अधूरा/);
    globalThis.fetch = async () => { throw new Error(fixtureValue); };
    await assert.rejects(oauthClientsApi.create('fixture-bearer', input), err =>
      err instanceof Error && !err.message.includes(fixtureValue));
  } finally { globalThis.fetch = original; }
});
