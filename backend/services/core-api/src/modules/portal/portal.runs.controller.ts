/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Runs Controller (Rule 16 §1, Rule 15)
 *
 * REST surface for DEPLOY, MIGRATE, and BACKUP execution and history.
 */

import { Context } from 'hono';
import { PortalRunsService } from './portal.runs.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';
import { simulatedRunNotice } from './portal.runs.plane';

export class PortalRunsController {
  /**
   * GET /api/v1/portal/runs?orgId=<uuid>&projectId=<uuid>&limit=50
   */
  public static async list(c: Context) {
    const orgId = resolvePortalOrgId(c);
    if (!orgId || !isUuid(orgId)) {
      return c.json({ error: 'Valid orgId is required' }, 400);
    }
    const projectId = c.req.query('projectId');
    const limit = Number(c.req.query('limit')) || 50;

    try {
      const runs = await PortalRunsService.listRuns(orgId, projectId, limit);
      return c.json({ data: runs });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /**
   * GET /api/v1/portal/runs/:id?orgId=<uuid>
   */
  public static async get(c: Context) {
    const id = c.req.param('id');
    const orgId = resolvePortalOrgId(c);

    if (!orgId || !isUuid(orgId) || !isUuid(id)) {
      return c.json({ error: 'Valid id and orgId are required' }, 400);
    }

    try {
      const run = await PortalRunsService.getRun(orgId, id);
      if (!run) {
        return c.json({ error: 'Run not found' }, 404);
      }
      return c.json({ data: run });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /**
   * POST /api/v1/portal/projects/:id/deploy?orgId=<uuid>
   */
  public static async deploy(c: Context) {
    const projectId = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const orgId = resolvePortalOrgId(c, body?.orgId);

    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid projectId and orgId are required' }, 400);
    }

    const user = c.get('user');
    const actor = user?.email || user?.id || 'OPERATOR';

    try {
      const run = await PortalRunsService.triggerDeploy(orgId, projectId, actor, 'HUMAN');
      return c.json(
        { data: run, simulated: run.simulated, notice: run.simulated ? simulatedRunNotice() : null },
        202
      );
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /**
   * POST /api/v1/portal/projects/:id/migrate?orgId=<uuid>
   */
  public static async migrate(c: Context) {
    const projectId = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const orgId = resolvePortalOrgId(c, body?.orgId);

    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid projectId and orgId are required' }, 400);
    }

    const user = c.get('user');
    const actor = user?.email || user?.id || 'OPERATOR';

    try {
      const run = await PortalRunsService.triggerMigrate(orgId, projectId, actor, 'HUMAN');
      return c.json(
        { data: run, simulated: run.simulated, notice: run.simulated ? simulatedRunNotice() : null },
        202
      );
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /**
   * POST /api/v1/portal/projects/:id/backup?orgId=<uuid>
   */
  public static async backup(c: Context) {
    const projectId = c.req.param('id');
    const body = await c.req.json().catch(() => ({}));
    const orgId = resolvePortalOrgId(c, body?.orgId);

    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid projectId and orgId are required' }, 400);
    }

    const user = c.get('user');
    const actor = user?.email || user?.id || 'OPERATOR';

    try {
      const run = await PortalRunsService.triggerBackup(orgId, projectId, actor, 'HUMAN');
      return c.json(
        { data: run, simulated: run.simulated, notice: run.simulated ? simulatedRunNotice() : null },
        202
      );
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
}

