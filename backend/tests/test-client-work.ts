/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work suite: central-admin project management, org-isolated client
 * portal reads, GitHub connection records, and scrape-job lifecycle.
 *
 * Pins the trust boundary: a client user only ever sees their own org's
 * project (another org gets 404), admin routes are superadmin-only, and
 * GitHub tokens never appear in API responses. The internal scraper is
 * unconfigured in tests, so jobs must stay 'queued' with an honest note.
 *
 * Run: NODE_ENV=test npx tsx backend/tests/test-client-work.ts
 */

import { app } from '../services/core-api/src/index';
import { db } from '../services/core-api/src/core/db/pool';
import { isBlockedHost, normalizePublicHttpUrl } from '../services/core-api/src/modules/client-work/client-work.http';
import {
  MAX_CONSUMED_GITHUB_STATES,
  consumeGithubState,
  createGithubState,
  runScrapeJob,
  verifyGithubState,
} from '../services/core-api/src/modules/client-work/client-work.integrations';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName} — ${detail || 'assertion failed'}`);
    failed++;
  }
}

const TRUSTED_PEER = { incoming: { socket: { remoteAddress: '127.0.0.1' } } };
const stamp = Date.now();

async function registerAndLogin(label: string) {
  const email = `${label}.${stamp}@nasven.com`;
  const password = 'ClientPass@123';
  const reg = await app.request('/api/v1/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: label, email, password, orgName: `Org ${label} ${stamp}` }),
  });
  const regJson = await reg.json();
  const userId = regJson.data?.user?.id as string;
  await app.request('/api/v1/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp: regJson.data?.devOtp }),
  });
  const login = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginJson = await login.json();
  const token = loginJson.data?.tokens?.accessToken as string;
  const orgRes = await db.query<{ org_id: string }>(
    'SELECT org_id FROM organization_members WHERE user_id = $1 LIMIT 1',
    [userId]
  );
  return { email, userId, token, orgId: orgRes.rows[0]?.org_id as string };
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

async function main() {
  console.log('\n===== CLIENT-WORK SUITE =====\n');

  const clientA = await registerAndLogin('client.a');
  const clientB = await registerAndLogin('client.b');
  const admin = await registerAndLogin('superadmin.cw');
  await db.query('UPDATE users SET is_superadmin = TRUE WHERE id = $1', [admin.userId]);
  // Re-login so the JWT carries the superadmin claim.
  const relogin = await app.request('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: admin.email, password: 'ClientPass@123' }),
  });
  const adminToken = (await relogin.json()).data?.tokens?.accessToken as string;
  assert(!!adminToken && !!clientA.token && !!clientB.token, 'test identities logged in');

  // 1. Admin creates a project for client A's org.
  const createRes = await app.request('/api/v1/client-work/admin/projects', {
    method: 'POST', headers: bearer(adminToken),
    body: JSON.stringify({
      orgId: clientA.orgId, clientName: 'Acme Traders', clientEmail: 'owner@acme.example',
      websiteUrl: 'https://acme.example', githubRepo: 'acme/site',
    }),
  }, TRUSTED_PEER);
  const createJson = await createRes.json();
  const projectId = createJson.data?.project?.id as string;
  assert(createRes.status === 201 && !!projectId, 'superadmin creates client project', `status ${createRes.status}`);
  assert(createJson.data?.project?.status === 'intake', 'new project starts at intake');

  // 2. Non-superadmin cannot use admin routes.
  const forbidden = await app.request('/api/v1/client-work/admin/projects', {
    method: 'POST', headers: bearer(clientA.token),
    body: JSON.stringify({ orgId: clientA.orgId, clientName: 'Nope' }),
  });
  assert(forbidden.status === 403, 'non-superadmin blocked from admin routes', `status ${forbidden.status}`);

  // 3. Portal: owner sees the project; another org sees nothing (404).
  const portalList = await app.request('/api/v1/client-work/portal/projects', { headers: bearer(clientA.token) });
  const portalJson = await portalList.json();
  assert(portalList.status === 200 && portalJson.data?.projects?.some((p: any) => p.id === projectId), 'client A portal lists own project');
  const otherDetail = await app.request(`/api/v1/client-work/portal/projects/${projectId}`, { headers: bearer(clientB.token) });
  assert(otherDetail.status === 404, 'client B cannot read client A project (404)', `status ${otherDetail.status}`);

  // 4. Admin adds a timeline event + moves status; client sees both.
  const eventRes = await app.request(`/api/v1/client-work/admin/projects/${projectId}/events`, {
    method: 'POST', headers: bearer(adminToken),
    body: JSON.stringify({ title: 'Design mockups shared', detail: 'Homepage + services pages' }),
  }, TRUSTED_PEER);
  assert(eventRes.status === 201, 'admin adds timeline event');
  const patchRes = await app.request(`/api/v1/client-work/admin/projects/${projectId}`, {
    method: 'PATCH', headers: bearer(adminToken),
    body: JSON.stringify({ status: 'design' }),
  }, TRUSTED_PEER);
  assert(patchRes.status === 200, 'admin moves project to design');

  const detail = await app.request(`/api/v1/client-work/portal/projects/${projectId}`, { headers: bearer(clientA.token) });
  const detailJson = await detail.json();
  assert(detailJson.data?.project?.status === 'design', 'client sees updated status');
  assert(
    (detailJson.data?.events ?? []).some((e: any) => e.title === 'Design mockups shared'),
    'client sees timeline event'
  );

  // 5. Manual GitHub connection record — visible to client, token never leaked.
  const ghRes = await app.request(`/api/v1/client-work/admin/projects/${projectId}/github`, {
    method: 'POST', headers: bearer(adminToken),
    body: JSON.stringify({ githubLogin: 'acme-dev', repoFullName: 'acme/site' }),
  }, TRUSTED_PEER);
  const ghJson = await ghRes.json();
  assert(ghRes.status === 201 && ghJson.data?.connection?.github_login === 'acme-dev', 'admin records GitHub connection');
  const detail2 = await app.request(`/api/v1/client-work/portal/projects/${projectId}`, { headers: bearer(clientA.token) });
  const detail2Json = await detail2.json();
  const conns = detail2Json.data?.githubConnections ?? [];
  assert(conns.length === 1 && conns[0].status === 'manual', 'client sees GitHub connection status');
  assert(!('access_token_encrypted' in (conns[0] ?? {})), 'API never returns the stored token');

  // 6. Scrape job with no internal scraper configured stays honestly queued.
  const jobRes = await app.request(`/api/v1/client-work/admin/projects/${projectId}/scrape-jobs`, {
    method: 'POST', headers: bearer(adminToken),
    body: JSON.stringify({ targetUrl: 'https://example.com' }),
  }, TRUSTED_PEER);
  const jobJson = await jobRes.json();
  assert(jobRes.status === 201 && jobJson.data?.job?.status === 'queued', 'scrape job queued when scraper unconfigured', `status ${jobRes.status} / ${jobJson.data?.job?.status}`);

  // 7. GitHub OAuth connect is env-gated (503 until app credentials exist).
  const connectRes = await app.request(`/api/v1/client-work/portal/github/connect?projectId=${projectId}`, {
    headers: bearer(clientA.token), redirect: 'manual',
  });
  const connectJson = await connectRes.json().catch(() => null);
  assert(
    connectRes.status === 503 && connectJson?.error?.code === 'GITHUB_OAUTH_NOT_CONFIGURED',
    'GitHub connect fails closed without OAuth env',
    `status ${connectRes.status}`
  );

  // 8. Portal payloads never leak internal ids or raw job internals.
  const detail3 = await app.request(`/api/v1/client-work/portal/projects/${projectId}`, { headers: bearer(clientA.token) });
  const detail3Json = await detail3.json();
  const portalEvents = detail3Json.data?.events ?? [];
  const portalJobs = detail3Json.data?.scrapeJobs ?? [];
  const portalConns = detail3Json.data?.githubConnections ?? [];
  const portalProject = detail3Json.data?.project ?? {};
  // Non-empty guards: the leak checks below must not pass vacuously.
  assert(portalEvents.length > 0 && portalJobs.length > 0 && portalConns.length > 0, 'portal detail has data to check');
  const portalEvent = portalEvents[0] ?? {};
  const portalJob = portalJobs[0] ?? {};
  assert(!('actor_user_id' in portalEvent) && !('org_id' in portalEvent), 'portal events omit internal ids');
  assert(!('created_by' in portalJob) && !('org_id' in portalJob), 'portal scrape jobs omit internal ids');
  assert(
    !('org_id' in portalConns[0]) && !('project_id' in portalConns[0]) && !('scopes' in portalConns[0]),
    'portal GitHub connections omit internal ids/scopes'
  );
  assert(!('org_id' in portalProject) && !('client_email' in portalProject), 'portal project omits internal fields');
  assert(!('finalUrl' in (portalJob.result_summary ?? {})) && !('note' in (portalJob.result_summary ?? {})), 'portal scan summary is allowlisted');

  // 9. SSRF guard: private/loopback/link-local/reserved literals are rejected.
  const blocked = [
    'http://localhost/',
    'http://localhost./',
    'http://localhost../',
    'http://foo.localhost/',
    'http://[::1]/',
    'http://[fe80::1]/',
    'http://[fd00::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[2002:7f00:1::1]/',
    'http://[2002:a9fe:a9fe::1]/',
    'http://[2002:c0a8:101::1]/',
    'http://169.254.169.254/latest/meta-data',
    'http://169.254.169.254./latest/meta-data',
    'http://10.0.0.1/',
    'http://192.168.1.1/',
    'http://172.20.0.1/',
    'http://100.64.0.1/',
    'http://0.0.0.0/',
    'ftp://acme.example/',
  ];
  for (const url of blocked) {
    assert(normalizePublicHttpUrl(url) === null, `SSRF guard blocks ${url}`);
  }
  assert(normalizePublicHttpUrl('https://acme.example/path') === 'https://acme.example/path', 'SSRF guard allows public URLs');
  assert(
    normalizePublicHttpUrl('http://[2002:801:101::1]/') === 'http://[2002:801:101::1]/',
    'SSRF guard allows 6to4 with public embedded IPv4 (8.1.1.1)'
  );
  // Resolver-rendered forms never pass URL normalization: dotted IPv4 tails in
  // mapped/compatible IPv6, expanded spellings, local NAT64, Teredo, TEST-NETs.
  const blockedHosts = [
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '::127.0.0.1',
    '0:0:0:0:0:ffff:7f00:1',
    '64:ff9b:1::7f00:1',
    '2001:0::1',
    '2001:2::1',
    '192.0.2.1',
    '198.51.100.9',
    '203.0.113.9',
    '0:0:0:0:0:ffff:127.0.0.1',
    '0:0:0:0:0:ffff:7f00:1',
    '64:ff9b:1::7f00:1',
    '64:ff9b:1::127.0.0.1',
    '2001:0::1',
    '2001:2::1',
    '2001:20::1',
  ];
  for (const h of blockedHosts) {
    assert(isBlockedHost(h) === true, `isBlockedHost blocks raw/resolver form ${h}`);
  }
  assert(isBlockedHost('::ffff:8.8.8.8') === false, 'isBlockedHost allows mapped public IPv4');
  assert(isBlockedHost('2001:4860:4860::8888') === false, 'isBlockedHost allows public IPv6');
  assert(
    normalizePublicHttpUrl('https://user:secret@acme.example/') === 'https://acme.example/',
    'URL normalization strips embedded credentials'
  );

  // 10. GitHub OAuth state: merely verifying must not consume the one-time
  // jti (another signed-in user opening the link could burn it); the bound
  // callback consumes it exactly once and replays are rejected.
  process.env.GITHUB_OAUTH_CLIENT_SECRET = 'test-state-secret';
  const ghState = createGithubState('org-1', 'proj-1', 'user-1');
  const verified = verifyGithubState(ghState);
  assert(!!verified && verifyGithubState(ghState) !== null, 'verifying a state does not consume it');
  assert(verified !== null && consumeGithubState(verified) && !consumeGithubState(verified), 'state jti is single-use');
  assert(verifyGithubState(ghState) === null, 'consumed state is rejected on replay');
  const tampered = `${ghState.slice(0, -1)}${ghState.endsWith('a') ? 'b' : 'a'}`;
  assert(verifyGithubState(tampered) === null, 'tampered state is rejected');
  delete process.env.GITHUB_OAUTH_CLIENT_SECRET;

  // 11. Repo dot-segments are rejected at write time (URL-normalization bypass).
  const badRepo = await app.request('/api/v1/client-work/admin/projects', {
    method: 'POST', headers: bearer(adminToken),
    body: JSON.stringify({ orgId: clientA.orgId, clientName: 'Bad Repo Co', githubRepo: 'acme/..' }),
  }, TRUSTED_PEER);
  const badRepoJson = await badRepo.json().catch(() => null);
  assert(badRepo.status === 400 && badRepoJson?.error?.code === 'GITHUB_REPO_INVALID', 'admin rejects dot-segment githubRepo', `status ${badRepo.status}`);

  // 12. GitHub-connect role gate reads the DB role, not stale JWT claims:
  // demote the client owner to MEMBER in the DB and the (still valid) JWT
  // must no longer pass the gate.
  process.env.GITHUB_OAUTH_CLIENT_ID = 'test-client-id';
  process.env.GITHUB_OAUTH_CLIENT_SECRET = 'test-client-secret';
  await db.query(
    'UPDATE organization_members SET role = $1 WHERE user_id = $2 AND org_id = $3',
    ['MEMBER', clientA.userId, clientA.orgId]
  );
  const demoted = await app.request(`/api/v1/client-work/portal/github/connect?projectId=${projectId}`, {
    headers: bearer(clientA.token), redirect: 'manual',
  });
  const demotedJson = await demoted.json().catch(() => null);
  assert(demoted.status === 403 && demotedJson?.error?.code === 'FORBIDDEN_ROLE', 'demoted member blocked from GitHub connect (DB role)', `status ${demoted.status}`);
  await db.query(
    'UPDATE organization_members SET role = $1 WHERE user_id = $2 AND org_id = $3',
    ['OWNER', clientA.userId, clientA.orgId]
  );
  delete process.env.GITHUB_OAUTH_CLIENT_ID;
  delete process.env.GITHUB_OAUTH_CLIENT_SECRET;

  // 13. Scraper response cap: an oversized upstream body fails the job with a
  // sanitized generic error (no upstream text persisted or leaked).
  const realFetch = globalThis.fetch;
  process.env.CRAWL4AI_BASE_URL = 'http://scraper.internal:11235';
  process.env.CRAWL4AI_API_TOKEN = 'test-scraper-token';
  globalThis.fetch = (async () => new Response('x'.repeat(2_000_001), { status: 200 })) as typeof fetch;
  try {
    await runScrapeJob(jobJson.data.job);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.CRAWL4AI_BASE_URL;
    delete process.env.CRAWL4AI_API_TOKEN;
  }
  const cappedJob = await db.query('SELECT status, error FROM scrape_jobs WHERE id = $1', [jobJson.data.job.id]);
  assert(
    cappedJob.rows[0]?.status === 'failed' && cappedJob.rows[0]?.error === 'Scraper request failed',
    'oversized scraper response fails job with sanitized error',
    JSON.stringify(cappedJob.rows[0])
  );

  // 14. State store fails closed at its cap: unexpired jtis are never evicted,
  // so a state consumed early can't become replayable by later traffic.
  const stateExp = Date.now() + 60_000;
  const statePayload = (jti: string) => ({ orgId: 'cap-org', projectId: 'cap-project', userId: 'cap-user', exp: stateExp, jti });
  for (let i = 0; i < MAX_CONSUMED_GITHUB_STATES; i++) consumeGithubState(statePayload(`cap-${i}`));
  assert(
    consumeGithubState(statePayload('cap-0')) === false,
    'earliest consumed state stays rejected after store reaches cap'
  );
  assert(
    consumeGithubState(statePayload('cap-overflow')) === false,
    'state consumption fails closed at cap instead of evicting a valid jti'
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAIL] suite crashed —', err);
  process.exit(1);
});
