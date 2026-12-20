/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client-work portal routes (client self-service) — strictly org-scoped by
 * the JWT orgId. A client can never read another organization's project.
 * GitHub OAuth connect/callback also live here (env-gated, fail-closed).
 */

import { Hono, type Context } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { env } from '../../core/config/env';
import {
  addEvent,
  getProject,
  listEvents,
  listGithubConnections,
  listProjects,
  listScrapeJobs,
  upsertGithubConnection,
} from './client-work.service';
import {
  consumeGithubState,
  createGithubState,
  githubConfigured,
  verifyGithubState,
} from './client-work.integrations';
import { db } from '../../core/db/pool';
import { verifySuperAdminDb } from '../../middlewares/rbac.middleware';
import { fail, ok, requireProject, toPortalProject, userOf } from './client-work.http';

/**
 * Only org owners/admins (or platform superadmins) may connect GitHub.
 * Role is revalidated against the DB, not trusted from the JWT alone: a
 * demoted OWNER/superadmin must lose the privilege immediately, not at
 * token expiry (same pattern as superAdminOnlyMiddleware).
 */
async function canManageGithub(c: Context): Promise<boolean> {
  const u = userOf(c);
  try {
    if (u.isSuperAdmin && (await verifySuperAdminDb(u.userId))) return true;
    if (!u.orgId) return false;
    const { rows } = await db.query(
      'SELECT role FROM organization_members WHERE user_id = $1 AND org_id = $2 AND is_active = TRUE LIMIT 1',
      [u.userId, u.orgId]
    );
    const role = rows[0]?.role;
    return role === 'OWNER' || role === 'ADMIN';
  } catch {
    return false; // DB failure must fail closed, never 500 into the OAuth flow
  }
}

/** Portal-safe scrape jobs: raw internal error text never reaches clients. */
function portalJobs(jobs: any[]) {
  return jobs.map((j) => {
    // JSONB comes back parsed from PostgreSQL; the in-memory test store keeps
    // whatever was written, so accept a JSON string too.
    let summary: Record<string, unknown> | null = null;
    try {
      const raw = typeof j.result_summary === 'string' ? JSON.parse(j.result_summary) : j.result_summary;
      if (raw && typeof raw === 'object') summary = raw;
    } catch { summary = null; }
    // Explicit allowlist: internal note/finalUrl and any future summary keys
    // must never auto-leak to the client.
    const safeSummary = summary
      ? {
          configured: summary.configured,
          statusCode: summary.statusCode,
          markdownChars: summary.markdownChars,
          internalLinks: summary.internalLinks,
          externalLinks: summary.externalLinks,
          images: summary.images,
        }
      : null;
    return {
      id: j.id,
      target_url: j.target_url,
      status: j.status,
      result_summary: safeSummary,
      error: j.status === 'failed' ? 'Scan failed — our team has been notified' : null,
      created_at: j.created_at,
      completed_at: j.completed_at ?? null,
    };
  });
}

/** Portal-safe timeline events: internal org/actor ids never reach clients. */
function portalEvents(events: any[]) {
  return events.map((e) => ({
    id: e.id,
    event_type: e.event_type,
    title: e.title,
    detail: e.detail ?? null,
    created_at: e.created_at,
  }));
}

/** Portal-safe GitHub connections: tenant/project ids and scopes stay internal. */
function portalGithubConnections(conns: any[]) {
  return conns.map((g) => ({
    id: g.id,
    github_login: g.github_login,
    repo_full_name: g.repo_full_name ?? null,
    status: g.status,
    connected_at: g.connected_at,
    last_sync_at: g.last_sync_at ?? null,
  }));
}

export const clientWorkPortalRouter = new Hono();
clientWorkPortalRouter.use('*', authMiddleware);

function portalOrg(c: Context): string | null {
  return userOf(c).orgId ?? null;
}

clientWorkPortalRouter.get('/projects', async (c) => {
  const orgId = portalOrg(c);
  if (!orgId) return ok(c, { projects: [] });
  const projects = await listProjects(orgId);
  return ok(c, { projects: projects.map(toPortalProject) });
});

clientWorkPortalRouter.get('/projects/:id', async (c) => {
  const orgId = portalOrg(c);
  if (!orgId) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const project = await requireProject(c.req.param('id'), orgId);
  if (!project) return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  const [events, github, scrapeJobs] = await Promise.all([
    listEvents(project.id, orgId),
    listGithubConnections(project.id, orgId),
    listScrapeJobs(project.id, orgId),
  ]);
  return ok(c, {
    project: toPortalProject(project),
    events: portalEvents(events),
    githubConnections: portalGithubConnections(github),
    scrapeJobs: portalJobs(scrapeJobs),
  });
});

clientWorkPortalRouter.get('/github/connect', async (c) => {
  if (!githubConfigured()) {
    return fail(c, 503, 'GITHUB_OAUTH_NOT_CONFIGURED', 'GitHub connect is not configured on the server yet');
  }
  if (!(await canManageGithub(c))) {
    return fail(c, 403, 'FORBIDDEN_ROLE', 'Only organization owners/admins can connect GitHub');
  }
  const orgId = portalOrg(c);
  const projectId = c.req.query('projectId') ?? '';
  if (!orgId || !(await requireProject(projectId, orgId))) {
    return fail(c, 404, 'PROJECT_NOT_FOUND', 'Project not found');
  }
  const redirectUri = `${env.API_PUBLIC_URL}/api/v1/client-work/portal/github/callback`;
  const params = new URLSearchParams({
    client_id: env.COWORK_GITHUB_CLIENT_ID,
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
  if (!code || !payload || payload.userId !== user.userId || payload.orgId !== (user.orgId ?? '') || !(await canManageGithub(c))) {
    return back('error');
  }
  // Consume only after the state is bound to this user/org: opening someone
  // else's connect link must not burn their one-time state.
  if (!consumeGithubState(payload)) return back('error');
  const project = await getProject(payload.projectId, payload.orgId);
  if (!project) return back('error');
  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.COWORK_GITHUB_CLIENT_ID,
        client_secret: env.COWORK_GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${env.API_PUBLIC_URL}/api/v1/client-work/portal/github/callback`,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const tokenJson: any = await tokenRes.json().catch(() => null);
    if (!tokenJson?.access_token) return back('error');
    // Require the granted scope to actually cover repo access.
    const grantedScopes = String(tokenJson.scope ?? '').split(/[,\s]+/).filter(Boolean);
    if (!grantedScopes.includes('repo')) return back('error');
    const userRes = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(30_000),
    });
    const ghUser: any = await userRes.json().catch(() => null);
    if (!ghUser?.login) return back('error');
    // If the project names a repo, verify this token can actually read it.
    if (project.github_repo) {
      const repoRes = await fetch(`https://api.github.com/repos/${project.github_repo}`, {
        headers: { Authorization: `Bearer ${tokenJson.access_token}`, Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(30_000),
      }).catch(() => null);
      if (!repoRes?.ok) return back('error');
    }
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
