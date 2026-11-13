/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — GitHub Repositories & Actions Secrets Controller (Rule 16)
 * Rule 12 (< 250 lines), Rule 13 (Real-Time API Documentation)
 */

import { Context } from 'hono';
import { PortalGithubService } from './portal.github.service';
import { PortalGithubReposService } from './portal.github.repos.service';
import { resolvePortalOrgId } from './portal.auth';
import { isUuid } from './portal.types';

function fail(c: Context, code: string, message: string, status: 400 | 404 | 500 | 501) {
  return c.json({ success: false, error: { code, message } }, status);
}

export class PortalGithubController {
  /** GET /api/v1/portal/github/install-url?orgId=... */
  public static async getInstallUrl(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const installUrl = PortalGithubService.getAppInstallUrl(orgId || undefined);
    const isConfigured = PortalGithubService.isConfigured();
    return c.json({
      success: true,
      data: {
        installUrl,
        appName: PortalGithubService.appName(),
        isConfigured,
      },
    });
  }

  /** GET /api/v1/portal/github/repos?orgId=... */
  public static async listRepositories(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) {
      return fail(c, 'INVALID_ORG_ID', 'Valid orgId is required', 400);
    }

    try {
      const { token } = await PortalGithubService.getOrgInstallationToken(orgId);
      const repos = await PortalGithubReposService.listRepositories(token);
      return c.json({
        success: true,
        data: {
          total: repos.length,
          repos,
        },
      });
    } catch (err: any) {
      const status = err.message?.includes('not configured') ? 501 : 500;
      return fail(c, 'LIST_REPOS_FAILED', err.message, status);
    }
  }

  /** GET /api/v1/portal/github/repos/:owner/:repo/commits?orgId=... */
  public static async getCommits(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');

    if (!orgId || !isUuid(orgId)) {
      return fail(c, 'INVALID_ORG_ID', 'Valid orgId is required', 400);
    }
    if (!owner || !repo) {
      return fail(c, 'INVALID_PARAMS', 'owner and repo are required', 400);
    }

    try {
      const { token } = await PortalGithubService.getOrgInstallationToken(orgId);
      const commits = await PortalGithubReposService.getCommits(token, owner, repo);
      return c.json({
        success: true,
        data: { commits },
      });
    } catch (err: any) {
      return fail(c, 'GET_COMMITS_FAILED', err.message, 500);
    }
  }

  /** GET /api/v1/portal/github/repos/:owner/:repo/secrets?orgId=... */
  public static async listSecrets(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');

    if (!orgId || !isUuid(orgId)) {
      return fail(c, 'INVALID_ORG_ID', 'Valid orgId is required', 400);
    }
    if (!owner || !repo) {
      return fail(c, 'INVALID_PARAMS', 'owner and repo are required', 400);
    }

    try {
      const { token } = await PortalGithubService.getOrgInstallationToken(orgId);
      const secrets = await PortalGithubReposService.listSecrets(token, owner, repo);
      return c.json({
        success: true,
        data: {
          total: secrets.length,
          secrets,
        },
      });
    } catch (err: any) {
      return fail(c, 'LIST_SECRETS_FAILED', err.message, 500);
    }
  }

  /** PUT /api/v1/portal/github/repos/:owner/:repo/secrets/:name?orgId=... */
  public static async setSecret(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const name = c.req.param('name');
    const body = await c.req.json().catch(() => null);
    const value = typeof body?.value === 'string' ? body.value : '';

    if (!orgId || !isUuid(orgId)) {
      return fail(c, 'INVALID_ORG_ID', 'Valid orgId is required', 400);
    }
    if (!owner || !repo || !name) {
      return fail(c, 'INVALID_PARAMS', 'owner, repo, and secret name are required', 400);
    }
    if (!value) {
      return fail(c, 'INVALID_VALUE', 'Secret value is required', 400);
    }

    try {
      const { token } = await PortalGithubService.getOrgInstallationToken(orgId);
      await PortalGithubReposService.setSecret(token, owner, repo, name, value);
      return c.json({
        success: true,
        message: `Secret ${name} encrypted with Libsodium sealed box and stored in GitHub Actions.`,
      });
    } catch (err: any) {
      return fail(c, 'SET_SECRET_FAILED', err.message, 500);
    }
  }

  /** DELETE /api/v1/portal/github/repos/:owner/:repo/secrets/:name?orgId=... */
  public static async deleteSecret(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const owner = c.req.param('owner');
    const repo = c.req.param('repo');
    const name = c.req.param('name');

    if (!orgId || !isUuid(orgId)) {
      return fail(c, 'INVALID_ORG_ID', 'Valid orgId is required', 400);
    }
    if (!owner || !repo || !name) {
      return fail(c, 'INVALID_PARAMS', 'owner, repo, and secret name are required', 400);
    }

    try {
      const { token } = await PortalGithubService.getOrgInstallationToken(orgId);
      await PortalGithubReposService.deleteSecret(token, owner, repo, name);
      return c.json({
        success: true,
        message: `Secret ${name} removed from repository GitHub Actions.`,
      });
    } catch (err: any) {
      return fail(c, 'DELETE_SECRET_FAILED', err.message, 500);
    }
  }
}

