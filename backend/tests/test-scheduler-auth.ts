/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Scheduler caller authentication: Google OIDC (in-app) and shared secret,
 * overlapping ticks, and reconcile safety. No network, no database: the JWKS
 * fetch is injected and db.query / the outbox are stubbed.
 */
(process.env as Record<string, string | undefined>).NODE_ENV ||= 'test';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { app } from '../services/core-api/src/index';
import { env } from '../services/core-api/src/core/config/env';
import { CryptoEngine } from '../services/core-api/src/core/security/crypto';
import { db } from '../services/core-api/src/core/db/pool';
import { setSchedulerJwksFetch } from '../services/core-api/src/middlewares/scheduler-auth.middleware';
import { resetGoogleKeyCache } from '../services/core-api/src/core/security/google-id-token';
import { INVALID_VERIFY_BUDGET, resetSchedulerGuard, screenToken } from '../services/core-api/src/middlewares/scheduler-abuse-guard';
import { jobsRouter } from '../services/core-api/src/modules/jobs/jobs.routes';
import { systemRouter } from '../services/core-api/src/modules/system/system.routes';
import { EventBus } from '../services/core-api/src/core/events/event.bus';
import { CoworkScheduler } from '../services/core-api/src/modules/cowork/cowork-scheduler';
import { checkSchedulerAuthAtStartup } from '../services/core-api/src/core/config/env.scheduler';
import { metrics } from '../services/core-api/src/core/observability/metrics.registry';
import { failStalePendingJobs, ORPHAN_EXTRA_MINUTES, RECONCILE_BATCH_LIMIT } from '../services/core-api/src/modules/jobs/jobs.reconcile';

const TICK = '/api/v1/system/internal/cron/outbox-tick';
const RECON = '/api/v1/jobs/internal/reconcile';
const AUD = 'https://core.example.test';
const SA = 'scheduler@proj.iam.gserviceaccount.com';
let passed = 0;
let failed = 0;
function check(ok: boolean, name: string, detail = '') {
  if (ok) { console.log(`[PASS] ${name}`); passed++; } else { console.error(`[FAIL] ${name} ${detail}`); failed++; }
}

const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
let served: Array<Record<string, unknown>> = [];
let fetches = 0;
const jwk = (k: crypto.KeyObject, kid: string) => ({ ...k.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' });
type JwksFetch = typeof fetch;
const keysResponse = () => new Response(JSON.stringify({ keys: served }), { status: 200 });
const fakeFetch: JwksFetch = (async () => {
  fetches++;
  return keysResponse();
}) as JwksFetch;
// Runtime-generated secrets (no literals in the source).
const rand = () => crypto.randomBytes(18).toString('hex');
const WORKER_SECRET = rand();
const TICK_SECRET = rand();
const RECON_SECRET = rand();
function token(over: Record<string, unknown> = {}, opt: { key?: crypto.KeyObject; kid?: string; alg?: jwt.Algorithm } = {}) {
  const claims = { iss: 'https://accounts.google.com', aud: AUD, email: SA, email_verified: true, ...over };
  return jwt.sign(claims, (opt.key || pair.privateKey) as any, {
    algorithm: opt.alg || 'RS256', keyid: opt.kid || 'k1', ...('exp' in over ? {} : { expiresIn: '5m' }),
  } as jwt.SignOptions);
}
const post = (path: string, headers: Record<string, string> = {}, body?: string, method = 'POST') =>
  app.request(path, { method, headers, body });
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

let queries = 0;
let ticks = 0;
const origQuery = db.query.bind(db);
const origDrain = EventBus.drainBatch;
const origCowork = CoworkScheduler.tick;
(db as any).query = async (...a: unknown[]) => { queries++; return { rows: [], rowCount: 0, command: 'UPDATE' }; };
(EventBus as any).drainBatch = async () => { ticks++; await new Promise((r) => setTimeout(r, 40)); return 3; };
(CoworkScheduler as any).tick = async () => undefined;
setSchedulerJwksFetch(fakeFetch);

const resetAll = () => { resetGoogleKeyCache(); resetSchedulerGuard(); };

async function oidc() {
  process.env.SCHEDULER_AUTH = 'oidc';
  process.env.SCHEDULER_OIDC_AUDIENCE = AUD;
  process.env.SCHEDULER_INVOKER_SA = SA;
  process.env.INTERNAL_WORKER_SECRET = WORKER_SECRET;
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  resetSchedulerGuard();
  served = [jwk(pair.publicKey, 'k1')];
  resetAll();

  let r = await post(TICK, bearer(token()));
  const b = (await r.json()) as any;
  check(r.status === 200 && b.success === true, 'oidc: valid token reaches the tick', `status ${r.status}`);
  r = await post(RECON, bearer(token()));
  check(r.status === 200, 'oidc: valid token reaches reconcile', `status ${r.status}`);

  const denied: Array<[string, Record<string, string>, number]> = [
    ['wrong audience', bearer(token({ aud: 'https://evil.test' })), 403],
    ['wrong issuer', bearer(token({ iss: 'https://evil.test' })), 403],
    ['wrong email', bearer(token({ email: 'other@proj.iam.gserviceaccount.com' })), 403],
    ['email_verified false', bearer(token({ email_verified: false })), 403],
    ['email_verified missing', bearer(token({ email_verified: undefined })), 403],
    ['expired', bearer(token({ exp: Math.floor(Date.now() / 1000) - 3600 })), 403],
    ['signed by a different key', bearer(token({}, { key: other.privateKey })), 403],
    ['unknown kid', bearer(token({}, { kid: 'nope' })), 403],
    ['token without exp', bearer(jwt.sign({ iss: 'https://accounts.google.com', aud: AUD, email: SA, email_verified: true }, pair.privateKey as any, { algorithm: 'RS256', keyid: 'k1' })), 403],
    ['HS256 confusion', bearer(token({}, { key: crypto.createSecretKey(Buffer.from('s')) as any, alg: 'HS256' })), 401],
    ['alg none', bearer(`${Buffer.from('{"alg":"none","kid":"k1"}').toString('base64url')}.${Buffer.from(`{"iss":"https://accounts.google.com","aud":"${AUD}","email":"${SA}","email_verified":true}`).toString('base64url')}.sig`), 401],
    ['malformed token', bearer('not.a.jwt'), 401],
    ['missing header', {}, 401],
    ['non-bearer scheme', { Authorization: `Basic ${token()}` }, 401],
    ['worker secret header only (ignored)', { 'X-Internal-Secret': WORKER_SECRET }, 401],
    ['tick secret header only (ignored)', { 'X-Internal-Secret': TICK_SECRET }, 401],
    ['reconcile secret header only (ignored)', { 'X-Internal-Secret': RECON_SECRET }, 401],
  ];
  queries = 0; ticks = 0;
  resetSchedulerGuard();
  for (const [name, h, want] of denied) {
    for (const path of [TICK, RECON]) {
      const res = await post(path, h);
      const text = await res.text();
      check(res.status === want && !/jwt|signature|audience|issuer|email/i.test(text), `oidc denies ${name} on ${path.split('/').pop()}`, `status ${res.status} ${text}`);
    }
  }
  check(queries === 0 && ticks === 0, 'oidc: denied calls touch no data and run no handler', `q=${queries} t=${ticks}`);

  process.env.SCHEDULER_OIDC_AUDIENCE = '';
  resetAll();
  check((await post(TICK, bearer(token({ aud: '' })))).status === 503, 'oidc: empty configured audience denies (fail closed)');
  process.env.SCHEDULER_OIDC_AUDIENCE = AUD;
  process.env.SCHEDULER_INVOKER_SA = '';
  check((await post(TICK, bearer(token({ email: '' })))).status === 503, 'oidc: empty configured SA denies (fail closed)');
  process.env.SCHEDULER_INVOKER_SA = SA;

  // Unknown kid refetch is rate limited.
  resetAll();
  resetSchedulerGuard();
  fetches = 0;
  await post(TICK, bearer(token()));
  await post(TICK, bearer(token({}, { kid: 'a' })));
  await post(TICK, bearer(token({}, { kid: 'b' })));
  check(fetches === 1, 'oidc: unknown kid does not trigger repeated JWKS refetch', `fetches ${fetches}`);
  await jwks();
}

async function jwks() {
  const realNow = Date.now;
  let clock = realNow();
  Date.now = () => clock;
  const slow: JwksFetch = (async () => {
    fetches++;
    await new Promise((r) => setTimeout(r, 30));
    return keysResponse();
  }) as JwksFetch;
  try {
    // Cold cache: concurrent bad-kid requests share one fetch.
    setSchedulerJwksFetch(slow);
    resetAll();
    resetSchedulerGuard();
    fetches = 0;
    const rs = await Promise.all(Array.from({ length: 10 }, (_, i) => post(TICK, bearer(token({}, { kid: `bad${i}` })))));
    check(fetches === 1, 'jwks: cold cache with 10 concurrent bad-kid requests makes one fetch', `fetches ${fetches}`);
    check(rs.every((r) => r.status === 403), 'jwks: unknown kids are denied with 403', rs.map((r) => r.status).join());
    fetches = 0;
    for (let i = 0; i < 5; i++) await post(TICK, bearer(token({}, { kid: `more${i}` })));
    check(fetches === 0, 'jwks: warm cache unknown kids do not refetch within the window', `fetches ${fetches}`);

    // Outage: 503, generic body, negatively cached, no handler, retried after the window.
    let fail = true;
    const outage: JwksFetch = (async () => {
      fetches++;
      if (fail) throw new Error('network down');
      return keysResponse();
    }) as JwksFetch;
    setSchedulerJwksFetch(outage);
    resetAll();
    fetches = 0; ticks = 0;
    const first = await post(TICK, bearer(token()));
    const text = await first.text();
    check(first.status === 503 && !/network|jwt|key/i.test(text), 'jwks: fetch failure returns generic 503', `status ${first.status} ${text}`);
    for (let i = 0; i < 5; i++) await post(TICK, bearer(token({}, { kid: `x${i}` })));
    check(fetches === 1 && ticks === 0, 'jwks: failed fetch is negatively cached and runs no handler', `fetches ${fetches} ticks ${ticks}`);
    fail = false;
    clock += 61_000;
    check((await post(TICK, bearer(token()))).status === 200 && fetches === 2, 'jwks: recovers after the refetch window');

    // Stale cache plus failing refresh: 503, throttled.
    clock += 2 * 60 * 60 * 1000;
    fail = true; fetches = 0;
    const s1 = await post(TICK, bearer(token()));
    for (let i = 0; i < 3; i++) await post(TICK, bearer(token()));
    check(s1.status === 503 && fetches === 1, 'jwks: stale cache with failed refresh is 503 and throttled', `status ${s1.status} fetches ${fetches}`);

    // 200 with an empty key list fails closed as unavailable.
    setSchedulerJwksFetch((async () => new Response(JSON.stringify({ keys: [] }), { status: 200 })) as JwksFetch);
    resetAll();
    check((await post(TICK, bearer(token()))).status === 503, 'jwks: empty key list fails closed with 503');
    const notOk: JwksFetch = (async () => new Response('{}', { status: 500 })) as JwksFetch;
    setSchedulerJwksFetch(notOk);
    resetAll();
    check((await post(TICK, bearer(token()))).status === 503, 'jwks: non-200 response fails closed with 503');
  } finally {
    Date.now = realNow;
    setSchedulerJwksFetch(fakeFetch);
    resetAll();
  }
}

async function secretMode() {
  process.env.SCHEDULER_AUTH = 'secret';
  process.env.INTERNAL_WORKER_SECRET = WORKER_SECRET;
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  const tick = { 'X-Internal-Secret': TICK_SECRET };
  const recon = { 'X-Internal-Secret': RECON_SECRET };
  check((await post(TICK, tick)).status === 200, 'secret: tick secret accepted on tick');
  check((await post(RECON, recon)).status === 200, 'secret: reconcile secret accepted on reconcile');
  queries = 0; ticks = 0;
  for (const path of [TICK, RECON]) {
    const name = path.split('/').pop();
    const own = path === TICK ? tick : recon;
    const foreign = path === TICK ? recon : tick;
    check((await post(path, { 'X-Internal-Secret': WORKER_SECRET })).status === 403, `secret: INTERNAL_WORKER_SECRET rejected on ${name}`);
    check((await post(path, foreign)).status === 403, `secret: the other endpoint's secret rejected on ${name}`);
    check((await post(path, { 'X-Internal-Secret': 'wrong' })).status === 403, `secret: wrong secret 403 on ${name}`);
    check((await post(path)).status === 401, `secret: missing secret 401 on ${name}`);
    check((await post(path, { ...bearer(token()) })).status === 401, `secret: bearer token ignored on ${name}`);
    check((await post(path, { ...own, ...bearer(token()) })).status === 200, `secret: explicit secret mode accepts its own secret on ${name}`);
  }
  // Dedicated secret missing: the worker secret must not take its place.
  for (const [path, envName] of [[TICK, 'SCHEDULER_TICK_SECRET'], [RECON, 'JOB_RECONCILE_SECRET']] as const) {
    process.env[envName] = '';
    for (const h of [WORKER_SECRET, '', 'x']) {
      const r = await post(path, h ? { 'X-Internal-Secret': h } : {});
      check(r.status === 401 || r.status === 403, `secret: no dedicated secret configured, "${h ? 'set' : 'empty'}" header denied on ${path.split('/').pop()}`, `status ${r.status}`);
    }
  }
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  // env resolves an empty secret to a dev default, so test the comparator directly.
  check(CryptoEngine.safeSecretEqual('anything', '') === false && CryptoEngine.safeSecretEqual('', '') === false, 'secret: empty expected secret never matches');

  // Cloud Run never accepts secret mode.
  process.env.K_SERVICE = 'core';
  for (const path of [TICK, RECON]) {
    const r = await post(path, path === TICK ? tick : recon);
    check(r.status === 503, `secret mode on Cloud Run (K_SERVICE) denied on ${path.split('/').pop()}`, `status ${r.status}`);
  }
  delete process.env.K_SERVICE;
  process.env.PLATFORM = 'cloud-run';
  check((await post(TICK, tick)).status === 503, 'secret mode with PLATFORM=cloud-run denied');
  delete process.env.PLATFORM;
  process.env.CLOUD_RUN_JOB = 'job';
  check((await post(TICK, tick)).status === 503, 'secret mode with CLOUD_RUN_JOB set denied');
  delete process.env.CLOUD_RUN_JOB;
}

async function failClosed() {
  process.env.INTERNAL_WORKER_SECRET = WORKER_SECRET;
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  process.env.SCHEDULER_OIDC_AUDIENCE = AUD;
  process.env.SCHEDULER_INVOKER_SA = SA;
  served = [jwk(pair.publicKey, 'k1')];
  resetAll();
  queries = 0; ticks = 0;
  const modes: Array<string | undefined> = [undefined, '', '   ', 'odic', 'oids', 'OIDC-', 'true', 'none', 'secrets'];
  for (const mode of modes) {
    if (mode === undefined) delete process.env.SCHEDULER_AUTH; else process.env.SCHEDULER_AUTH = mode;
    for (const path of [TICK, RECON]) {
      const secret = path === TICK ? TICK_SECRET : RECON_SECRET;
      const r = await post(path, { 'X-Internal-Secret': secret, ...bearer(token()) });
      const text = await r.text();
      check(r.status === 503 && !/oidc|secret|mode/i.test(text), `SCHEDULER_AUTH=${JSON.stringify(mode)} denies ${path.split('/').pop()} with a generic 503`, `status ${r.status} ${text}`);
    }
  }
  check(queries === 0 && ticks === 0, 'denied mode runs no handler and no data work', `q=${queries} t=${ticks}`);
  // Startup reports the reason, without values.
  const errs: string[] = [];
  const origErr = console.error;
  console.error = (m?: unknown) => { errs.push(String(m)); };
  try {
    process.env.SCHEDULER_AUTH = 'odic';
    const ev = checkSchedulerAuthAtStartup();
    check(ev.join() === 'scheduler.auth_denied.mode_unrecognised' && errs.length === 1 && !errs[0].includes('odic') && !errs[0].includes(TICK_SECRET), 'startup logs one error for an unrecognised mode without values', errs.join());
    delete process.env.SCHEDULER_AUTH;
    check(checkSchedulerAuthAtStartup().join() === 'scheduler.auth_denied.mode_not_set', 'startup reports a missing mode');
    process.env.SCHEDULER_AUTH = 'secret';
    process.env.K_SERVICE = 'core';
    check(checkSchedulerAuthAtStartup().join() === 'scheduler.auth_denied.secret_mode_on_cloud_run', 'startup reports secret mode on Cloud Run');
    delete process.env.K_SERVICE;
    process.env.SCHEDULER_AUTH = 'oidc';
    process.env.SCHEDULER_INVOKER_SA = '';
    check(checkSchedulerAuthAtStartup().join() === 'scheduler.auth_denied.oidc_config_incomplete' && /nasven_scheduler_auth_mode\{mode="denied"\} 1/.test(metrics.render()), 'startup reports incomplete oidc config and the gauge shows denied');
    process.env.SCHEDULER_INVOKER_SA = SA;
    check(checkSchedulerAuthAtStartup().length === 0 && /nasven_scheduler_auth_mode\{mode="oidc"\} 1/.test(metrics.render()), 'complete oidc is quiet and the gauge shows oidc');
  } finally {
    console.error = origErr;
    process.env.SCHEDULER_AUTH = '';
  }
}

async function shape() {
  process.env.SCHEDULER_AUTH = 'secret';
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  const goodFor = (path: string) => ({ 'X-Internal-Secret': path === TICK ? TICK_SECRET : RECON_SECRET });
  for (const m of ['GET', 'PUT', 'DELETE']) {
    for (const path of [TICK, RECON]) {
      const r = await post(path, goodFor(path), undefined, m);
      check(r.status === 404 || r.status === 405, `${m} rejected on ${path.split('/').pop()}`, `status ${r.status}`);
    }
  }
  queries = 0;
  const big = 'x'.repeat(5000);
  for (const path of [TICK, RECON]) {
    const name = path.split('/').pop();
    check((await post(path, { ...goodFor(path), 'Content-Length': String(big.length) }, big)).status === 413, `oversized Content-Length rejected on ${name}`);
    check((await post(path, { ...goodFor(path), 'Content-Length': '-1' })).status === 413, `bogus Content-Length rejected on ${name}`);
    // Headerless (no Content-Length, as with HTTP/2) and false Content-Length bodies, through the whole app and through the route chain alone.
    const router = path === TICK ? systemRouter : jobsRouter;
    const sub = path === TICK ? '/internal/cron/outbox-tick' : '/internal/reconcile';
    const viaApp = await post(path, goodFor(path), big);
    check(viaApp.status === 413, `headerless oversized body is 413 on ${name} (whole app)`, `status ${viaApp.status}`);
    const headerless = await router.request(sub, { method: 'POST', headers: goodFor(path), body: big });
    check(headerless.status === 413, `headerless oversized body is 413 on ${name} (route guard alone)`, `status ${headerless.status}`);
    const chunked = await router.request(sub, {
      method: 'POST', headers: goodFor(path), duplex: 'half',
      body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } }),
    } as RequestInit);
    check(chunked.status === 413, `streamed (chunked) oversized body is 413 on ${name} (route guard alone)`, `status ${chunked.status}`);
    const falseLen = await router.request(sub, { method: 'POST', headers: { ...goodFor(path), 'Content-Length': '10' }, body: big });
    check(falseLen.status === 413, `false Content-Length with an oversized body is 413 on ${name} (route guard alone)`, `status ${falseLen.status}`);
    const before = queries + ticks;
    await router.request(sub, { method: 'POST', headers: goodFor(path), body: big });
    check(queries + ticks === before, `oversized body runs no handler on ${name}`);
    const small = await router.request(sub, { method: 'POST', headers: goodFor(path), body: '{"olderThanMinutes":90}' });
    check(small.status === 200, `small body still accepted on ${name}`, `status ${small.status}`);
  }
}

async function overlap() {
  process.env.SCHEDULER_AUTH = 'secret';
  process.env.SCHEDULER_TICK_SECRET = TICK_SECRET;
  const good = { 'X-Internal-Secret': TICK_SECRET };
  ticks = 0;
  const [a, b] = await Promise.all([post(TICK, good), post(TICK, good)]);
  const claims = [((await a.json()) as any).data.claimed, ((await b.json()) as any).data.claimed].sort();
  check(ticks === 1 && claims[0] === 0 && claims[1] === 3, 'overlapping ticks: one drains, the other is skipped', `drains ${ticks} claimed ${claims}`);

  (EventBus as any).drainBatch = async () => { throw new Error(`db password=${WORKER_SECRET} down`); };
  const f = await post(TICK, good);
  const text = await f.text();
  check(f.status === 500 && !text.includes(WORKER_SECRET) && !/password/.test(text), 'failing tick returns generic 500', `status ${f.status} ${text}`);
  const again = await post(TICK, good);
  check(again.status === 500, 'running flag is released after a failed tick');
  (EventBus as any).drainBatch = origDrain;
}

async function reconcile() {
  process.env.SCHEDULER_AUTH = 'secret';
  process.env.JOB_RECONCILE_SECRET = RECON_SECRET;
  let seen: unknown[] = [];
  let sql = '';
  let upd = '';
  let updParams: unknown[] = [];
  await failStalePendingJobs(async (s, p = []) => {
    if (/^SELECT id, claim_token FROM system_jobs/.test(s)) { sql = s; seen = p; return { rows: [{ id: 'j1', claim_token: 'tok1' }], rowCount: 1, command: 'SELECT' } as any; }
    if (/^UPDATE system_jobs SET status = 'FAILED'/.test(s)) { upd = s; updParams = p; }
    return { rows: [], rowCount: 0, command: 'UPDATE' } as any;
  }, 15);
  check(/status = 'PENDING'/.test(sql) && /claim_token IS NOT NULL AND lease_expires_at < CURRENT_TIMESTAMP - make_interval/.test(sql) && seen[0] === 15,
    'reconcile SQL targets claimed PENDING rows whose lease expired before the floor');
  check(/claim_token IS NULL AND updated_at < CURRENT_TIMESTAMP - make_interval\(mins => \$1::int \+ \$3::int\)/.test(sql) && seen[2] === ORPHAN_EXTRA_MINUTES && ORPHAN_EXTRA_MINUTES >= 60,
    'reconcile SQL fails never-claimed rows only after the floor plus a long horizon, counted from the last update', JSON.stringify(seen));
  check(/job_type = ANY\(\$2::text\[\]\)/.test(sql) && Array.isArray(seen[1]) && (seen[1] as string[]).includes('PDF_REPORT') && !(seen[1] as string[]).includes('BULK_IMPORT') && !(seen[1] as string[]).includes('OCR_EXTRACT'),
    'reconcile only targets Cloud Tasks job types', JSON.stringify(seen[1]));
  check(new RegExp(`LIMIT ${RECONCILE_BATCH_LIMIT}\\b`).test(sql) && RECONCILE_BATCH_LIMIT === 100, 'reconcile batch is capped at 100');
  check(/WHERE id = \$4 AND claim_token IS NOT DISTINCT FROM \$5 AND status = 'PENDING'/.test(upd) && updParams[3] === 'j1' && updParams[4] === 'tok1'
    && /claim_token = NULL/.test(upd) && /lease_expires_at < CURRENT_TIMESTAMP - make_interval/.test(upd),
    'reconcile only fails the row whose fencing token it selected, re-checks the lease, and clears the token', JSON.stringify(updParams));
  check(!/created_at/.test(sql) && !/created_at/.test(upd), 'reconcile does not fail rows by creation age (queue wait)');
  const good = { 'X-Internal-Secret': RECON_SECRET, 'Content-Type': 'application/json' };
  let params: unknown[] = [];
  (db as any).query = async (_s: string, p: unknown[]) => { params = p; return { rows: [], rowCount: 0, command: 'UPDATE' }; };
  await post(RECON, good, JSON.stringify({ olderThanMinutes: 1 }));
  check(params[0] === 60, 'olderThanMinutes=1 is clamped to the 60 minute floor', `got ${params[0]}`);
  await post(RECON, good);
  check(params[0] === 60, 'empty body uses the 60 minute floor', `got ${params[0]}`);
}

async function abuse() {
  process.env.SCHEDULER_AUTH = 'oidc';
  process.env.SCHEDULER_OIDC_AUDIENCE = AUD;
  process.env.SCHEDULER_INVOKER_SA = SA;
  process.env.SCHEDULER_INVOKER_SUB = '';
  served = [jwk(pair.publicKey, 'k1')];
  (EventBus as any).drainBatch = async () => { ticks++; return 0; };
  const realNow = Date.now;
  let clock = realNow();
  Date.now = () => clock;
  try {
    const count = (o: string) => Number(new RegExp(`nasven_scheduler_auth_total\\{outcome="${o}"\\} (\\d+)`).exec(metrics.render())?.[1] ?? 0);
    resetAll();
    queries = 0; ticks = 0; fetches = 0;
    // Unrelated user traffic exhausts the global per-IP limiter; the scheduler is not affected.
    for (let i = 0; i < 260; i++) await app.request('/api/v1/jobs/x-not-a-route');
    check((await app.request('/api/v1/jobs/x-not-a-route')).status === 429, 'user traffic is rate limited');
    // Malformed, oversized and claim-mismatched tokens are refused without verification or budget.
    const cheap = [
      {}, bearer('x'), bearer('not.a.jwt'), bearer('a'.repeat(5000)), bearer(token({ aud: 'https://evil.test' })),
      bearer(token({ email: 'other@proj.iam.gserviceaccount.com' })), { Authorization: `Bearer ${'a.b.c'.repeat(2000)}` },
    ];
    for (let i = 0; i < 300; i++) await post(i % 2 ? TICK : RECON, cheap[i % cheap.length]);
    check(queries === 0 && ticks === 0 && fetches <= 1, 'cheap-rejected invalid calls run no handler, no data work and at most one JWKS fetch', `q=${queries} t=${ticks} f=${fetches}`);
    const r = await post(TICK, bearer(token()));
    check(r.status === 200 && ticks === 1, 'valid tick succeeds after the invalid flood and after user traffic exhausted the IP bucket', `status ${r.status} ticks ${ticks}`);
    for (let i = 0; i < 100; i++) await post(TICK, bearer(token()));
    check(count('oidc_budget_spent') === 0, 'valid scheduler calls never spend or hit the verification budget');

    // Forged tokens that pass the screen: verification count is bounded, the rest answer 429 before any crypto.
    resetAll();
    const forged = token({}, { key: other.privateKey });
    const statuses: number[] = [];
    for (let i = 0; i < 200; i++) statuses.push((await post(i % 2 ? TICK : RECON, bearer(forged))).status);
    const verifiedForged = statuses.filter((s) => s === 403).length;
    check(verifiedForged >= INVALID_VERIFY_BUDGET && verifiedForged <= INVALID_VERIFY_BUDGET + 1 && statuses.filter((s) => s === 429).length === 200 - verifiedForged,
      `200 forged calls cause only ${INVALID_VERIFY_BUDGET} verifications, the rest are 429`, `403=${verifiedForged} 429=${statuses.filter((s) => s === 429).length}`);
    check(queries === 0, 'forged calls do no database work', `q=${queries}`);
    clock += 61_000;
    const after = await post(TICK, bearer(token()));
    check(after.status === 200, 'valid tick succeeds again after the budget refills', `status ${after.status}`);
    // Concurrency (#978 review): the budget is reserved before the first await, so a parallel burst
    // cannot pass the check together. Exactly INVALID_VERIFY_BUDGET forged calls are verified.
    resetAll();
    const burst = await Promise.all(Array.from({ length: 200 }, (_, i) => post(i % 2 ? TICK : RECON, bearer(forged))));
    const burst403 = burst.filter((x) => x.status === 403).length;
    check(burst403 >= INVALID_VERIFY_BUDGET && burst403 <= INVALID_VERIFY_BUDGET + 1 && burst.filter((x) => x.status === 429).length === 200 - burst403,
      `200 parallel forged calls cause only ${INVALID_VERIFY_BUDGET} verifications`, `403=${burst403}`);
    // Parallel valid calls (in-flight reservations stay below the budget) refund, so they never drain it.
    resetAll();
    const valids = await Promise.all(Array.from({ length: 20 }, () => post(TICK, bearer(token()))));
    check(valids.every((x) => x.status === 200), '20 parallel valid calls all succeed and refund their reservations', valids.map((x) => x.status).join());
    const forgedAfterValid = await Promise.all(Array.from({ length: 40 }, () => post(TICK, bearer(forged))));
    check(forgedAfterValid.filter((x) => x.status === 403).length >= INVALID_VERIFY_BUDGET, 'full budget is still available after parallel valid calls');
    // The pre-auth claim screen compares audience and email in constant time and handles any length.
    check(screenToken(token(), AUD, SA) === 'ok', 'screen: matching audience and email pass');
    check(screenToken(token({ aud: AUD + 'x' }), AUD, SA) === 'mismatch' && screenToken(token({ aud: 'a' }), AUD, SA) === 'mismatch', 'screen: audience of another length is a mismatch');
    check(screenToken(token({ email: SA + 'x' }), AUD, SA) === 'mismatch' && screenToken(token({ email: 'a@b' }), AUD, SA) === 'mismatch', 'screen: email of another length is a mismatch');
    check(screenToken(token({ aud: 5 as unknown as string }), AUD, SA) === 'mismatch' && screenToken(token({ email: ['x'] as unknown as string }), AUD, SA) === 'mismatch', 'screen: non-string claims are a mismatch');
    // A JWKS outage is not the caller's fault and does not spend the budget.
    resetAll();
    setSchedulerJwksFetch((async () => { throw new Error('down'); }) as JwksFetch);
    const outage = [];
    for (let i = 0; i < 100; i++) outage.push((await post(TICK, bearer(token()))).status);
    check(outage.every((st) => st === 503), 'jwks outage answers 503 and never spends the verification budget', outage.join());
  } finally {
    Date.now = realNow;
    (EventBus as any).drainBatch = origDrain;
    setSchedulerJwksFetch(fakeFetch);
    resetAll();
  }
}

async function hardening() {
  process.env.SCHEDULER_AUTH = 'oidc';
  process.env.SCHEDULER_OIDC_AUDIENCE = AUD;
  process.env.SCHEDULER_INVOKER_SA = SA;
  served = [jwk(pair.publicKey, 'k1')];
  resetAll();
  (db as any).query = async () => { queries++; return { rows: [], rowCount: 0, command: 'UPDATE' }; };

  // Optional unique id (sub) check, skipped when empty.
  process.env.SCHEDULER_INVOKER_SUB = '';
  check((await post(TICK, bearer(token({ sub: 'any' })))).status === 200, 'sub: empty SCHEDULER_INVOKER_SUB skips the check');
  process.env.SCHEDULER_INVOKER_SUB = '1234567890';
  check((await post(TICK, bearer(token({ sub: '1234567890' })))).status === 200, 'sub: matching sub accepted');
  check((await post(TICK, bearer(token({ sub: '999' })))).status === 403, 'sub: different sub denied (recreated account)');
  check((await post(RECON, bearer(token()))).status === 403, 'sub: missing sub denied when configured');
  process.env.SCHEDULER_INVOKER_SUB = '';

  // Null-key path: the kid exists in the JWKS but the entry is unusable, so no key is found.
  served = [{ kty: 'RSA', kid: 'k1', n: 'AQAB', e: 'AQAB' }, { kty: 'EC', kid: 'k2' }];
  resetAll();
  queries = 0; ticks = 0;
  const unusable = await post(TICK, bearer(token()));
  check([403, 503].includes(unusable.status) && ticks === 0 && queries === 0, 'unusable JWKS entry denies and runs nothing', `status ${unusable.status}`);
  served = [jwk(pair.publicKey, 'k1')];
  resetAll();

  // Oversized token is refused before any decoding or key fetch.
  fetches = 0;
  const big = token({ pad: 'p'.repeat(5000) }); // otherwise valid, only too long
  resetAll();
  check((await post(TICK, bearer(big))).status === 401 && fetches === 0, 'oversized bearer token is 401 without a JWKS fetch');

  // The limiter never answers 429 for the two scheduler paths, whatever the client IP bucket.
  let limited = 0;
  for (let i = 0; i < 300; i++) for (const path of [TICK, RECON]) if ((await post(path)).status === 429) limited++;
  check(limited === 0, 'rate limiter exempts the scheduler routes (600 unauthenticated calls, no 429)', `429s ${limited}`);
  let other = 0;
  for (let i = 0; i < 300; i++) if ((await app.request('/api/v1/jobs/x-not-a-route')).status === 429) other++;
  check(other > 0, 'rate limiter still limits other paths');

  // Production secret mode warns once, without values.
  const warns: string[] = [];
  const origWarn = console.warn;
  console.warn = (m?: unknown) => { warns.push(String(m)); };
  const penv = process.env as Record<string, string | undefined>;
  const origEnv = penv.NODE_ENV;
  try {
    penv.NODE_ENV = 'production';
    process.env.SCHEDULER_AUTH = 'secret';
    const ev = checkSchedulerAuthAtStartup();
    check(ev.join() === 'scheduler.secret_mode_in_production' && warns.length === 1 && !warns.join().includes(TICK_SECRET), 'startup warns once about explicit secret mode in production without values', warns.join());
    penv.NODE_ENV = 'test';
    check(checkSchedulerAuthAtStartup().length === 0 && /nasven_scheduler_auth_mode\{mode="secret"\} 1/.test(metrics.render()), 'no warning outside production and the gauge shows secret');
  } finally {
    console.warn = origWarn;
    penv.NODE_ENV = origEnv;
    process.env.SCHEDULER_AUTH = '';
  }
}

async function main() {
  try {
    await oidc();
    await secretMode();
    await failClosed();
    await shape();
    await overlap();
    await reconcile();
    await abuse();
    await hardening();
  } finally {
    (db as any).query = origQuery;
    (EventBus as any).drainBatch = origDrain;
    (CoworkScheduler as any).tick = origCowork;
    setSchedulerJwksFetch(undefined);
  }
  console.log(`\n===== RESULT: ${passed} passed, ${failed} failed =====\n`);
  process.exit(failed > 0 ? 1 : 0);
}
main().catch((e) => { console.error('[FAIL] suite crashed', e); process.exit(1); });
