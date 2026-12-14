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
  createGithubState,
  githubConfigured,
  verifyGithubState,
} from './client-work.integrations';
import { fail, ok, requireProject, userOf } from './client-work.http';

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
  const project = await requireProject(c.req.param('id'), orgId);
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
  if (!orgId || !(await requireProject(projectId, orgId))) {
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
