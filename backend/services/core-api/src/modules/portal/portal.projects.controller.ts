/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Projects Controller (Rule 16 §1)
 *
 * REST surface for one-job project creation and management.
 * Strictly Superadmin only (guarded by portalRouter middleware).
 */

import { Context } from 'hono';
import { PortalProjectsService } from './portal.projects.service';
import { isUuid } from './portal.types';

export class PortalProjectsController {
  /**
   * GET /api/v1/portal/projects?orgId=<uuid>&limit=50
   */
  public static async list(c: Context) {
    const orgId = c.req.query('orgId') || c.get('activeOrgId');
    if (!orgId || !isUuid(orgId)) {
      return c.json({ error: 'Valid orgId query parameter is required' }, 400);
    }
    const limit = Number(c.req.query('limit')) || 50;

    try {
      const projects = await PortalProjectsService.listByOrg(orgId, limit);
      return c.json({ data: projects });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /**
   * GET /api/v1/portal/projects/:id?orgId=<uuid>
   */
  public static async get(c: Context) {
    const id = c.req.param('id');
    const orgId = c.req.query('orgId') || c.get('activeOrgId');

    if (!orgId || !isUuid(orgId) || !isUuid(id)) {
      return c.json({ error: 'Valid id and orgId are required' }, 400);
    }

    try {
      const project = await PortalProjectsService.getById(orgId, id);
      if (!project) {
        return c.json({ error: 'Project not found' }, 404);
      }
      return c.json({ data: project });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /**
   * POST /api/v1/portal/projects
   * Body: { orgId, name, targetType, repoFullName, domain, hostingRef?, dbRef? }
   */
  public static async create(c: Context) {
    const body = await c.req.json().catch(() => ({}));
    const orgId = body.orgId || c.get('activeOrgId');

    if (!orgId || !isUuid(orgId)) {
      return c.json({ error: 'Valid orgId is required' }, 400);
    }

    if (!body.name || !body.targetType || !body.repoFullName || !body.domain) {
      return c.json(
        { error: 'Fields name, targetType, repoFullName and domain are required' },
        400
      );
    }

    const user = c.get('user');
    const actor = user?.email || user?.id || 'SUPERADMIN';

    try {
      const project = await PortalProjectsService.createProject(
        {
          orgId,
          name: String(body.name),
          targetType: body.targetType,
          repoFullName: String(body.repoFullName),
          domain: String(body.domain),
          hostingRef: body.hostingRef,
          dbRef: body.dbRef,
        },
        actor,
        'HUMAN'
      );
      return c.json({ data: project }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  /**
   * DELETE /api/v1/portal/projects/:id?orgId=<uuid>
   */
  public static async remove(c: Context) {
    const id = c.req.param('id');
    const orgId = c.req.query('orgId') || c.get('activeOrgId');

    if (!orgId || !isUuid(orgId) || !isUuid(id)) {
      return c.json({ error: 'Valid id and orgId are required' }, 400);
    }

    const user = c.get('user');
    const actor = user?.email || user?.id || 'SUPERADMIN';

    try {
      await PortalProjectsService.deleteProject(orgId, id, actor, 'HUMAN');
      return c.json({ success: true, message: 'Project removed successfully' });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
}
