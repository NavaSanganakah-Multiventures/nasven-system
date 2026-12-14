/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work admin routes (central core) — platform superadmin only,
 * IP-guarded via superAdminOnlyMiddleware.
 */

import { Hono } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { db } from '../../core/db/pool';
import {
  PROJECT_STATUSES,
  addEvent,
  createProject,
  createScrapeJob,
  listEvents,
  listGithubConnections,
  listProjects,
  listScrapeJobs,
  updateProject,
  upsertGithubConnection,
} from './client-work.service';
import { runScrapeJob } from './client-work.integrations';
import { ID_RE, fail, isHttpUrl, ok, requireProject, userOf } from './client-work.http';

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
  const project = await requireProject(c.req.param('id'));
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const [events, github, scrapeJobs] = await Promise.all([
    listEvents(project.id),
    listGithubConnections(project.id, project.org_id),
    listScrapeJobs(project.id, project.org_id),
  ]);
  return ok(c, { project, events, githubConnections: github, scrapeJobs });
});

clientWorkAdminRouter.patch('/projects/:id', async (c) => {
  const before = await requireProject(c.req.param('id'));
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
  const project = await requireProject(c.req.param('id'));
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
  const project = await requireProject(c.req.param('id'));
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
  const project = await requireProject(c.req.param('id'));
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
