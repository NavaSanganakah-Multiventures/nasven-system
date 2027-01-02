/**
 * Offline test: worker claim/callback authentication (Google ID token + per-job HMAC)
 * through the real handlers on a mounted Hono app, and the Google ID token verifier.
 * All secrets and keys are generated at runtime.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Hono } from 'hono';
import { workerCallback, workerClaim, workerRelease, type InternalDeps } from '../services/core-api/src/modules/jobs/jobs.internal';
import { signCallback, SIGNATURE_HEADER } from '../services/core-api/src/modules/jobs/jobs.callback-auth';
import { GoogleKeysUnavailable, GoogleTokenMalformed, resetGoogleKeyCache, verifyGoogleIdToken } from '../services/core-api/src/core/security/google-id-token';

const SECRET = randomBytes(24).toString('hex');
process.env.JOB_CALLBACK_SECRET = SECRET;
const AUD = 'https://core.example.run.app';
const WORKER_SA = 'worker-run@example.iam.gserviceaccount.com';
const JOB = randomUUID();
const CLAIM_TOKEN = randomBytes(32).toString('hex');

const calls: string[] = [];
const deps: InternalDeps = {
  query: async sql => {
    calls.push('claim');
    return { rows: /^UPDATE/.test(sql) ? [{ attempt: 1 }] : [], rowCount: 1, command: 'X' };
  },
  transaction: (async (work: any) => work(async () => { calls.push('callback'); return { rows: [], rowCount: 0, command: 'X' }; })) as any,
  verifyToken: async token => {
    if (token === 'unavailable') throw new GoogleKeysUnavailable('down');
    if (token === 'wrong-sa') return { email: 'deployer@example.iam.gserviceaccount.com', email_verified: true, aud: AUD, iss: 'accounts.google.com' };
    if (token === 'good') return { email: WORKER_SA, email_verified: true, aud: AUD, iss: 'accounts.google.com' };
    throw new Error('bad token');
  },
};
const app = new Hono();
app.post('/claim', c => workerClaim(c, deps));
app.post('/callback', c => workerCallback(c, deps));
app.post('/release', c => workerRelease(c, deps));

const body = (extra: Record<string, unknown> = {}) => JSON.stringify({ jobId: JOB, claimToken: CLAIM_TOKEN, attempt: 1, status: 'COMPLETED', ...extra });
const post = (path: string, raw: string, headers: Record<string, string>) =>
  app.request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: raw });
const sig = (raw: string, key = SECRET, claim = CLAIM_TOKEN, job: string = JOB) => ({ [SIGNATURE_HEADER]: signCallback(key, job, claim, raw) });

test('secret mode: the per-job HMAC is required and bound to job, claim and body', async () => {
  delete process.env.JOB_CALLBACK_AUTH;
  const raw = body();
  calls.length = 0;
  assert.equal((await post('/callback', raw, {})).status, 403, 'no signature');
  assert.equal((await post('/callback', raw, { 'X-Internal-Secret': SECRET })).status, 403, 'the old shared-secret header is no longer enough');
  assert.equal((await post('/callback', raw, sig(raw, randomBytes(24).toString('hex')))).status, 403, 'wrong key');
  assert.equal((await post('/callback', raw, sig(raw, SECRET, randomBytes(32).toString('hex')))).status, 403, 'other claim token');
  assert.equal((await post('/callback', raw, sig(raw, SECRET, CLAIM_TOKEN, randomUUID()))).status, 403, 'other job');
  assert.equal((await post('/callback', body({ status: 'FAILED' }), sig(raw))).status, 403, 'signature of a different body');
  assert.equal((await post('/callback', raw, { [SIGNATURE_HEADER]: 'zz' })).status, 403, 'garbage signature');
  assert.deepEqual(calls, [], 'nothing reached the database');
  assert.equal((await post('/callback', raw, sig(raw))).status, 404, 'valid signature reaches the handler (unknown job)');
  assert.deepEqual(calls, ['callback']);
  const claimRaw = JSON.stringify({ jobId: JOB });
  assert.equal((await post('/claim', claimRaw, {})).status, 403);
  assert.equal((await post('/claim', claimRaw, sig(claimRaw, SECRET, ''))).status, 200);
  // release is authenticated like callback: unsigned or wrongly signed calls never reach the database.
  calls.length = 0;
  const relRaw = body({ status: undefined });
  assert.equal((await post('/release', relRaw, {})).status, 403);
  assert.equal((await post('/release', relRaw, sig(relRaw, randomBytes(24).toString('hex')))).status, 403);
  assert.deepEqual(calls, []);
  assert.equal((await post('/release', relRaw, sig(relRaw))).status, 200);
  assert.deepEqual(calls, ['claim']);
});

test('iam mode: valid ID token AND valid HMAC are both required', async () => {
  Object.assign(process.env, { JOB_CALLBACK_AUTH: 'iam', JOB_CALLBACK_AUDIENCE: AUD + '/', JOB_CALLBACK_WORKER_SA: WORKER_SA });
  try {
    const raw = body();
    calls.length = 0;
    const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
    assert.equal((await post('/callback', raw, sig(raw))).status, 401, 'HMAC without ID token');
    assert.equal((await post('/callback', raw, { ...bearer('good'), Authorization: 'Basic good' })).status, 401, 'wrong scheme');
    assert.equal((await post('/callback', raw, { ...bearer('garbage'), ...sig(raw) })).status, 401, 'invalid ID token');
    assert.equal((await post('/callback', raw, { ...bearer('wrong-sa'), ...sig(raw) })).status, 403, 'token of another service account');
    assert.equal((await post('/callback', raw, { ...bearer('good') })).status, 403, 'ID token without HMAC');
    assert.equal((await post('/callback', raw, { ...bearer('good'), ...sig(raw, randomBytes(24).toString('hex')) })).status, 403, 'ID token with wrong HMAC');
    assert.equal((await post('/callback', raw, { ...bearer('unavailable'), ...sig(raw) })).status, 503, 'JWKS outage is transient');
    assert.equal((await post('/claim', JSON.stringify({ jobId: JOB }), bearer('good'))).status, 403, 'claim needs HMAC too');
    assert.deepEqual(calls, [], 'no database access before both checks pass');
    assert.equal((await post('/callback', raw, { ...bearer('good'), ...sig(raw) })).status, 404, 'both valid: handler reached');
    const claimRaw = JSON.stringify({ jobId: JOB });
    assert.equal((await post('/claim', claimRaw, { ...bearer('good'), ...sig(claimRaw, SECRET, '') })).status, 200);
    // iam mode without audience or service account fails closed.
    delete process.env.JOB_CALLBACK_WORKER_SA;
    assert.equal((await post('/callback', raw, { ...bearer('good'), ...sig(raw) })).status, 403);
  } finally {
    for (const k of ['JOB_CALLBACK_AUTH', 'JOB_CALLBACK_AUDIENCE', 'JOB_CALLBACK_WORKER_SA']) delete process.env[k];
  }
});

test('cloud-tasks dispatch mode defaults to iam; malformed bodies never reach the database', async () => {
  process.env.JOB_DISPATCH_MODE = 'cloud-tasks';
  try {
    const raw = body();
    assert.equal((await post('/callback', raw, sig(raw))).status, 403, 'iam default with nothing configured rejects');
  } finally { delete process.env.JOB_DISPATCH_MODE; }
  calls.length = 0;
  for (const raw of ['not json', '{}', JSON.stringify({ jobId: 'not-a-uuid' })]) {
    const res = await post('/callback', raw, sig(raw, SECRET, '', ''));
    assert.ok([400, 403].includes(res.status));
  }
  const bad = JSON.stringify({ jobId: 'not-a-uuid' });
  assert.equal((await post('/claim', bad, sig(bad, SECRET, '', 'not-a-uuid'))).status, 400);
  assert.deepEqual(calls, []);
});

test('cloud-tasks dispatch ignores JOB_CALLBACK_AUTH=secret (review v1 #1): the ID token stays mandatory', async () => {
  Object.assign(process.env, { JOB_DISPATCH_MODE: 'cloud-tasks', JOB_CALLBACK_AUTH: 'secret', JOB_CALLBACK_AUDIENCE: AUD, JOB_CALLBACK_WORKER_SA: WORKER_SA });
  try {
    const raw = body();
    calls.length = 0;
    assert.equal((await post('/callback', raw, sig(raw))).status, 401, 'valid HMAC without ID token is refused');
    const claimRaw = JSON.stringify({ jobId: JOB });
    assert.equal((await post('/claim', claimRaw, sig(claimRaw, SECRET, ''))).status, 401, 'claim too');
    assert.deepEqual(calls, [], 'nothing reached the database');
    assert.equal((await post('/callback', raw, { Authorization: 'Bearer good', ...sig(raw) })).status, 404, 'ID token plus HMAC still works');
  } finally {
    for (const k of ['JOB_DISPATCH_MODE', 'JOB_CALLBACK_AUTH', 'JOB_CALLBACK_AUDIENCE', 'JOB_CALLBACK_WORKER_SA']) delete process.env[k];
  }
});

test('Google key rotation: an unknown kid refetches once, rate limited (review v1 #9)', async () => {
  const a = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const b = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwkOf = (pair: typeof a, kid: string) => ({ ...pair.publicKey.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' });
  let published = [jwkOf(a, 'old')];
  let fetches = 0;
  const fetchFn = (async () => { fetches += 1; return new Response(JSON.stringify({ keys: published }), { status: 200 }); }) as typeof fetch;
  let nowMs = 1_800_000_000_000;
  const deps = { fetchFn, now: () => nowMs };
  const mint = (pair: typeof a, kid: string) => jwt.sign(
    { iss: 'accounts.google.com', aud: AUD, email: WORKER_SA, email_verified: true, exp: nowMs / 1000 + 600 },
    pair.privateKey, { algorithm: 'RS256', keyid: kid, noTimestamp: true });
  resetGoogleKeyCache();
  await verifyGoogleIdToken(mint(a, 'old'), AUD, deps);
  assert.equal(fetches, 1);
  published = [jwkOf(a, 'old'), jwkOf(b, 'new')];
  nowMs += 5_000;
  await assert.rejects(verifyGoogleIdToken(mint(b, 'new'), AUD, deps), 'inside the rate limit window the cache is kept');
  assert.equal(fetches, 1, 'no refetch within 60 s');
  nowMs += 120_000;
  assert.equal((await verifyGoogleIdToken(mint(b, 'new'), AUD, deps)).email, WORKER_SA, 'rotated key accepted after one refetch');
  assert.equal(fetches, 2);
  await verifyGoogleIdToken(mint(b, 'new'), AUD, deps);
  assert.equal(fetches, 2, 'known kid uses the cache');
  await assert.rejects(verifyGoogleIdToken(mint(b, 'forged'), AUD, deps));
  await assert.rejects(verifyGoogleIdToken(mint(b, 'forged2'), AUD, deps));
  assert.equal(fetches, 2, 'forged kids cannot drive fetches inside the window');
});

test('Google ID token verifier: signature, issuer, audience, expiry, email, algorithm, key outage', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const fetchOk = (async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 })) as typeof fetch;
  const nowSec = 1_800_000_000;
  const deps = { fetchFn: fetchOk, now: () => nowSec * 1000 };
  const mint = (claims: Record<string, unknown>, key = privateKey, opts: jwt.SignOptions = {}) =>
    jwt.sign({ iss: 'https://accounts.google.com', aud: AUD, email: WORKER_SA, email_verified: true, iat: nowSec, exp: nowSec + 600, ...claims },
      key, { algorithm: 'RS256', keyid: 'k1', noTimestamp: true, ...opts });
  resetGoogleKeyCache();
  assert.equal((await verifyGoogleIdToken(mint({}), AUD, deps)).email, WORKER_SA);
  const reject = async (label: string, token: string) => { resetGoogleKeyCache(); await assert.rejects(verifyGoogleIdToken(token, AUD, deps), () => true, label); };
  await reject('wrong audience', mint({ aud: 'https://evil.example' }));
  await reject('wrong issuer', mint({ iss: 'https://evil.example' }));
  await reject('expired', mint({ exp: nowSec - 10 }));
  await reject('unverified email', mint({ email_verified: false }));
  await reject('other signing key', mint({}, other.privateKey));
  await reject('unknown kid', jwt.sign({ aud: AUD }, privateKey, { algorithm: 'RS256', keyid: 'nope' }));
  await reject('HS256 with the public key as secret', jwt.sign({ iss: 'accounts.google.com', aud: AUD, email: WORKER_SA, email_verified: true },
    jwk.n!, { algorithm: 'HS256', keyid: 'k1' }));
  await reject('no exp claim', jwt.sign({ iss: 'https://accounts.google.com', aud: AUD, email: WORKER_SA, email_verified: true }, privateKey, { algorithm: 'RS256', keyid: 'k1', noTimestamp: true }));
  await reject('alg none', `${Buffer.from('{"alg":"none","kid":"k1"}').toString('base64url')}.${Buffer.from(JSON.stringify({ aud: AUD })).toString('base64url')}.`);
  resetGoogleKeyCache();
  await assert.rejects(verifyGoogleIdToken(mint({}), '', deps), /audience/, 'an empty audience is refused');
  await assert.rejects(verifyGoogleIdToken(jwt.sign({ aud: AUD }, jwk.n!, { algorithm: 'HS256', keyid: 'k1' }), AUD, deps), GoogleTokenMalformed, 'non RS256 is reported as malformed');
  resetGoogleKeyCache();
  await assert.rejects(verifyGoogleIdToken(mint({}), AUD, { ...deps, fetchFn: (async () => new Response(JSON.stringify({ keys: [] }), { status: 200 })) as typeof fetch }), GoogleKeysUnavailable, 'an empty key list is unavailable, not a verdict');
  resetGoogleKeyCache();
  await assert.rejects(verifyGoogleIdToken(mint({}), AUD, { ...deps, fetchFn: (async () => new Response('x', { status: 500 })) as typeof fetch }), GoogleKeysUnavailable);
  resetGoogleKeyCache();
  await assert.rejects(verifyGoogleIdToken(mint({}), AUD, { ...deps, fetchFn: (async () => { throw new Error('network'); }) as typeof fetch }), GoogleKeysUnavailable);
});
