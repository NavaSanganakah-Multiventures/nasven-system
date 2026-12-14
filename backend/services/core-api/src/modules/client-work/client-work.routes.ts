/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work routes.
 *
 * /admin/*   — platform superadmin only (central core admin; IP-guarded).
 * /portal/*  — authenticated client users; strictly org-scoped by JWT orgId.
 *              A client can never read another organization's project.
 */

import { Hono, type Context } from 'hono';
import { authMiddleware, type AuthenticatedUser } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import {
  PROJECT_STATUSES,
  addEvent,
  createGithubState,
  createProject,
  createScrapeJob,
  getProject,
  githubConfigured,
  listEvents,
  listGithubConnections,
  listProjects,
  listScrapeJobs,
  runScrapeJob,
  updateProject,
  upsertGithubConnection,
  verifyGithubState,
} from './client-work.service';

const fail = (c: Context, status: number, code: string, message: string) =>
  c.json({ success: false, error: { code, message } }, status as 400 | 401 | 403 | 404 | 500 | 503);
const ok = (c: Context, data: unknown, status = 200) => c.json({ success: true, data }, status as 200 | 201);
const userOf = (c: Context) => c.get('user') as AuthenticatedUser;

// IDs are opaque (UUIDs in PostgreSQL, rec_* in the mock store); they are
// only ever used as bound SQL parameters, so a charset/length sanity check
// is enough — the lookup itself decides existence.
const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

async function requireProject(c: Context, id: string, orgId?: string) {
  if (!ID_RE.test(id)) return null;
  return getProject(id, orgId);
}

// ---------------------------------------------------------------------------
// Admin (central core) — superadmin only
// ---------------------------------------------------------------------------

export const clientWorkAdminRouter = new Hono();
clientWorkAdminRouter.use('*', authMiddleware, superAdminOnlyMiddleware());

clientWorkAdminRouter.get('/projects', async (c) => {
  const status = c.req.query('status');
  if (status && !(PROJECT_STATUSES as readonly string[]).includes(status)) {
    return fail(c, 400, 'STATUS_INVALID', `status must be one of: ${PROJECT_STATUSES.join(', ')}`);
  }
  return ok(c, { projects: await listProjects(undefined, status) });
});

clientWorkAdminRouter.post('/projects', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { orgId, clientName, clientEmail, websiteUrl, githubRepo, notes } = body ?? {};
  if (!orgId || !ID_RE.test(String(orgId))) return fail(c, 400, 'ORG_ID_INVALID', 'A valid orgId is required');
  if (!clientName || typeof clientName !== 'string' || !clientName.trim()) {
    return fail(c, 400, 'CLIENT_NAME_REQUIRED', 'clientName is required');
  }
  if (websiteUrl != null && String(websiteUrl).trim() && !isHttpUrl(String(websiteUrl))) {
    return fail(c, 400, 'WEBSITE_URL_INVALID', 'websiteUrl must be an http(s) URL');
  }
  const org = await db.query('SELECT id FROM organizations WHERE id = $1', [orgId]);
  if (!org.rows[0]) return fail(c, 404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
  const project = await createProject({
    orgId, clientName: clientName.trim(), clientEmail: clientEmail ?? null,
    websiteUrl: websiteUrl ?? null, githubRepo: githubRepo ?? null, notes: notes ?? null,
    createdBy: userOf(c).userId,
  });
  return ok(c, { project }, 201);
});

clientWorkAdminRouter.get('/projects/:id', async (c) => {
  const project = await requireProject(c, c.req.param('id'));
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const [events, github, scrapeJobs] = await Promise.all([
    listEvents(project.id),
    listGithubConnections(project.id, project.org_id),
    listScrapeJobs(project.id, project.org_id),
  ]);
  return ok(c, { project, events, githubConnections: github, scrapeJobs });
});

clientWorkAdminRouter.patch('/projects/:id', async (c) => {
  const before = await requireProject(c, c.req.param('id'));
  if (!before) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const body = await c.req.json().catch(() => ({}));
  const patch: Record<string, string | null> = {};
  if (body.status !== undefined) {
    if (!(PROJECT_STATUSES as readonly string[]).includes(body.status)) {
      return fail(c, 400, 'STATUS_INVALID', `status must be one of: ${PROJECT_STATUSES.join(', ')}`);
    }
    patch.status = body.status;
  }
  if (body.client_name !== undefined) patch.client_name = body.client_name != null ? String(body.client_name) : null;
  if (body.website_url !== undefined) {
    if (body.website_url != null && String(body.website_url).trim() && !isHttpUrl(String(body.website_url))) {
      return fail(c, 400, 'WEBSITE_URL_INVALID', 'website_url must be an http(s) URL');
    }
    patch.website_url = body.website_url != null ? String(body.website_url) : null;
  }
  if (body.github_repo !== undefined) patch.github_repo = body.github_repo != null ? String(body.github_repo) : null;
  if (body.notes !== undefined) patch.notes = body.notes != null ? String(body.notes) : null;
  const project = await updateProject(before.id, patch);
  if (patch.status && patch.status !== before.status) {
    await addEvent({
      orgId: before.org_id, projectId: before.id, eventType: 'status',
      title: `Status: ${before.status} -> ${patch.status}`, actorUserId: userOf(c).userId,
    });
  }
  return ok(c, { project });
});

clientWorkAdminRouter.post('/projects/:id/events', async (c) => {
  const project = await requireProject(c, c.req.param('id'));
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const body = await c.req.json().catch(() => ({}));
  if (!body?.title || typeof body.title !== 'string' || !body.title.trim()) {
    return fail(c, 400, 'TITLE_REQUIRED', 'title is required');
  }
  const event = await addEvent({
    orgId: project.org_id, projectId: project.id, eventType: body.eventType ?? 'note',
    title: body.title.trim(), detail: body.detail ?? null, actorUserId: userOf(c).userId,
  });
  return ok(c, { event }, 201);
});

clientWorkAdminRouter.post('/projects/:id/github', async (c) => {
  const project = await requireProject(c, c.req.param('id'));
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const body = await c.req.json().catch(() => ({}));
  if (!body?.githubLogin) return fail(c, 400, 'GITHUB_LOGIN_REQUIRED', 'githubLogin is required');
  const connection = await upsertGithubConnection({
    orgId: project.org_id, projectId: project.id, githubLogin: String(body.githubLogin),
    repoFullName: body.repoFullName ?? project.github_repo ?? null,
    scopes: body.scopes ?? null, status: 'manual',
  });
  await addEvent({
    orgId: project.org_id, projectId: project.id, eventType: 'github_connected',
    title: `GitHub recorded: ${body.githubLogin}`, actorUserId: userOf(c).userId,
  });
  return ok(c, { connection }, 201);
});

clientWorkAdminRouter.post('/projects/:id/scrape-jobs', async (c) => {
  const project = await requireProject(c, c.req.param('id'));
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const body = await c.req.json().catch(() => ({}));
  const targetUrl = String(body?.targetUrl ?? project.website_url ?? '').trim();
  if (!targetUrl || !isHttpUrl(targetUrl)) {
    return fail(c, 400, 'TARGET_URL_INVALID', 'targetUrl (or project website_url) must be an http(s) URL');
  }
  const job = await createScrapeJob({ orgId: project.org_id, projectId: project.id, targetUrl, createdBy: userOf(c).userId });
  // Run now when the internal scraper is configured; when it is not, the job
  // stays 'queued' with an explanatory summary (never silently dropped).
  await runScrapeJob(job);
  const { rows } = await db.query('SELECT * FROM scrape_jobs WHERE id = $1', [job.id]);
  await addEvent({
    orgId: project.org_id, projectId: project.id, eventType: 'scrape_job',
    title: `Scrape job ${rows[0]?.status ?? 'queued'}: ${targetUrl}`, actorUserId: userOf(c).userId,
  });
  return ok(c, { job: rows[0] ?? job }, 201);
});

// ---------------------------------------------------------------------------
// Portal (client self-service) — strictly org-scoped by JWT orgId
// ---------------------------------------------------------------------------

export const clientWorkPortalRouter = new Hono();
clientWorkPortalRouter.use('*', authMiddleware);

function portalOrg(c: Context): string | null {
  return userOf(c).orgId ?? null;
}

clientWorkPortalRouter.get('/projects', async (c) => {
  const orgId = portalOrg(c);
  if (!orgId) return ok(c, { projects: [] });
  return ok(c, { projects: await listProjects(orgId) });
});

clientWorkPortalRouter.get('/projects/:id', async (c) => {
  const orgId = portalOrg(c);
  if (!orgId) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const project = await requireProject(c, c.req.param('id'), orgId);
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const [events, github, scrapeJobs] = await Promise.all([
    listEvents(project.id, orgId),
    listGithubConnections(project.id, orgId),
    listScrapeJobs(project.id, orgId),
  ]);
  return ok(c, { project, events, githubConnections: github, scrapeJobs });
});

clientWorkPortalRouter.get('/github/connect', async (c) => {
  if (!githubConfigured()) {
    return fail(c, 503, 'GITHUB_OAUTH_NOT_CONFIGURED', 'GitHub connect is not configured on the server yet');
  }
  const orgId = portalOrg(c);
  const projectId = c.req.query('projectId') ?? '';
  if (!orgId || !(await requireProject(c, projectId, orgId))) {
    return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  const redirectUri = `${new URL(c.req.url).origin}/api/v1/client-work/portal/github/callback`;
  const params = new URLSearchParams({
    client_id: env.GITHUB_OAUTH_CLIENT_ID,
    redirect_uri: redirectUri,
    scope: 'repo read:user',
    state: createGithubState(orgId, projectId, userOf(c).userId),
  });
  return c.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`, 302);
});

clientWorkPortalRouter.get('/github/callback', async (c) => {
  const back = (result: string) => c.redirect(`${env.CLIENT_PORTAL_URL}/?github=${result}`, 302);
  const code = c.req.query('code');
  const state = c.req.query('state') ?? '';
  const payload = verifyGithubState(state);
  const user = userOf(c);
  if (!code || !payload || payload.userId !== user.userId || payload.orgId !== (user.orgId ?? '')) {
    return back('error');
  }
  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GITHUB_OAUTH_CLIENT_ID,
        client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
        code,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const tokenJson: any = await tokenRes.json().catch(() => null);
    if (!tokenJson?.access_token) return back('error');
    const userRes = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(30_000),
    });
    const ghUser: any = await userRes.json().catch(() => null);
    if (!ghUser?.login) return back('error');
    const project = await getProject(payload.projectId, payload.orgId);
    await upsertGithubConnection({
      orgId: payload.orgId, projectId: payload.projectId, githubLogin: String(ghUser.login),
      repoFullName: project?.github_repo ?? null, accessToken: String(tokenJson.access_token),
      scopes: String(tokenJson.scope ?? ''), status: 'connected',
    });
    await addEvent({
      orgId: payload.orgId, projectId: payload.projectId, eventType: 'github_connected',
      title: `GitHub connected: ${ghUser.login}`, actorUserId: user.userId,
    });
    return back('connected');
  } catch {
    return back('error');
  }
});

// ---------------------------------------------------------------------------

export const clientWorkRouter = new Hono();
clientWorkRouter.route('/admin', clientWorkAdminRouter);
clientWorkRouter.route('/portal', clientWorkPortalRouter);
