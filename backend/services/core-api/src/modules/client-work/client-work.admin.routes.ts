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
import { ID_RE, fail, isValidRepoFullName, normalizePublicHttpUrl, ok, requireProject, resolvesToPublicAddress, userOf } from './client-work.http';

// GitHub repo values are validated with isValidRepoFullName (client-work.http),
// which also rejects dot-segments that would normalize away in fetch URLs.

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
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  const { orgId, clientName, clientEmail, websiteUrl, githubRepo, notes } = body ?? {};
  if (!orgId || !ID_RE.test(String(orgId))) return fail(c, 400, 'ORG_ID_INVALID', 'A valid orgId is required');
  if (!clientName || typeof clientName !== 'string' || !clientName.trim() || clientName.trim().length > 200) {
    return fail(c, 400, 'CLIENT_NAME_REQUIRED', 'clientName is required (max 200 chars)');
  }
  if (clientEmail != null && (typeof clientEmail !== 'string' || clientEmail.length > 255 || (clientEmail.trim() && !clientEmail.includes('@')))) {
    return fail(c, 400, 'CLIENT_EMAIL_INVALID', 'clientEmail must be a valid email (max 255 chars)');
  }
  let websiteUrlNorm: string | null = null;
  if (websiteUrl != null && String(websiteUrl).trim()) {
    websiteUrlNorm = normalizePublicHttpUrl(String(websiteUrl));
    if (!websiteUrlNorm) return fail(c, 400, 'WEBSITE_URL_INVALID', 'websiteUrl must be a public http(s) URL');
  }
  if (githubRepo != null && String(githubRepo).trim() && !isValidRepoFullName(String(githubRepo))) {
    return fail(c, 400, 'GITHUB_REPO_INVALID', 'githubRepo must look like owner/repo');
  }
  if (notes != null && (typeof notes !== 'string' || notes.length > 5000)) {
    return fail(c, 400, 'NOTES_TOO_LONG', 'notes max 5000 chars');
  }
  const org = await db.query('SELECT id FROM organizations WHERE id = $1', [orgId]);
  if (!org.rows[0]) return fail(c, 404, 'ORGANIZATION_NOT_FOUND', 'Organization not found');
  const project = await createProject({
    orgId, clientName: clientName.trim(), clientEmail: clientEmail ?? null,
    websiteUrl: websiteUrlNorm, githubRepo: githubRepo != null && String(githubRepo).trim() ? String(githubRepo).trim() : null, notes: notes ?? null,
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
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  const patch: Record<string, string | null> = {};
  if (body.status !== undefined) {
    if (!(PROJECT_STATUSES as readonly string[]).includes(body.status)) {
      return fail(c, 400, 'STATUS_INVALID', `status must be one of: ${PROJECT_STATUSES.join(', ')}`);
    }
    patch.status = body.status;
  }
  if (body.client_name !== undefined) {
    // client_name is NOT NULL in the schema: reject non-strings and empty/null
    // values here with a clear 400 instead of a DB error or "[object Object]".
    if (typeof body.client_name !== 'string') return fail(c, 400, 'CLIENT_NAME_INVALID', 'client_name must be a string');
    const name = body.client_name.trim();
    if (!name || name.length > 200) return fail(c, 400, 'CLIENT_NAME_INVALID', 'client_name is required (max 200 chars)');
    patch.client_name = name;
  }
  if (body.website_url !== undefined) {
    if (body.website_url != null && String(body.website_url).trim()) {
      const norm = normalizePublicHttpUrl(String(body.website_url));
      if (!norm) return fail(c, 400, 'WEBSITE_URL_INVALID', 'website_url must be a public http(s) URL');
      patch.website_url = norm;
    } else {
      patch.website_url = null;
    }
  }
  if (body.github_repo !== undefined) {
    if (body.github_repo != null && String(body.github_repo).trim() && !isValidRepoFullName(String(body.github_repo))) {
      return fail(c, 400, 'GITHUB_REPO_INVALID', 'github_repo must look like owner/repo');
    }
    patch.github_repo = body.github_repo != null && String(body.github_repo).trim() ? String(body.github_repo).trim() : null;
  }
  if (body.notes !== undefined) {
    if (body.notes != null && (typeof body.notes !== 'string' || body.notes.length > 5000)) {
      return fail(c, 400, 'NOTES_TOO_LONG', 'notes max 5000 chars');
    }
    patch.notes = body.notes != null ? String(body.notes) : null;
  }
  const project = await updateProject(before.id, patch);
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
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
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  if (!body?.title || typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 255) {
    return fail(c, 400, 'TITLE_REQUIRED', 'title is required (max 255 chars)');
  }
  if (body.detail != null && (typeof body.detail !== 'string' || body.detail.length > 2000)) {
    return fail(c, 400, 'DETAIL_TOO_LONG', 'detail max 2000 chars');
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
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  if (!body?.githubLogin || typeof body.githubLogin !== 'string' || !/^[A-Za-z0-9-]+$/.test(body.githubLogin) || body.githubLogin.length > 120) {
    return fail(c, 400, 'GITHUB_LOGIN_REQUIRED', 'githubLogin must be a valid GitHub username');
  }
  if (body.repoFullName != null && String(body.repoFullName).trim() && !isValidRepoFullName(String(body.repoFullName))) {
    return fail(c, 400, 'GITHUB_REPO_INVALID', 'repoFullName must look like owner/repo');
  }
  const connection = await upsertGithubConnection({
    orgId: project.org_id, projectId: project.id, githubLogin: String(body.githubLogin),
    repoFullName: body.repoFullName != null && String(body.repoFullName).trim() ? String(body.repoFullName).trim() : (project.github_repo ?? null),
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
  const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
  const rawTarget = String(body?.targetUrl ?? project.website_url ?? '').trim();
  const targetUrl = rawTarget ? normalizePublicHttpUrl(rawTarget) : null;
  if (!targetUrl) {
    return fail(c, 400, 'TARGET_URL_INVALID', 'targetUrl (or project website_url) must be a public http(s) URL');
  }
  if (!(await resolvesToPublicAddress(targetUrl))) {
    return fail(c, 400, 'TARGET_URL_NOT_PUBLIC', 'targetUrl resolves to a non-public address');
  }
  const job = await createScrapeJob({ orgId: project.org_id, projectId: project.id, targetUrl, createdBy: userOf(c).userId });
  await addEvent({
    orgId: project.org_id, projectId: project.id, eventType: 'scrape_job',
    title: `Scrape job queued: ${targetUrl}`, actorUserId: userOf(c).userId,
  });
  // Fire-and-forget: runScrapeJob always settles the row (completed/failed).
  // If the process dies mid-run a job can remain 'running' — visible in the
  // admin list by its age; a stale-reaper is a Phase-3 queue concern.
  void runScrapeJob(job).catch(() => undefined);
  return ok(c, { job }, 201);
});
