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
    body: JSON.stringify({ targetUrl: 'https://acme.example' }),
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

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('[FAIL] suite crashed —', err);
  process.exit(1);
});
