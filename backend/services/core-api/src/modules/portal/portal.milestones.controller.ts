/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Milestones Controller (Rule 16 §1, Rule 12 < 250 lines)
 */

import { Context } from 'hono';
import { PortalMilestonesService } from './portal.milestones.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

export class PortalMilestonesController {
  public static async list(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }

    try {
      const milestones = await PortalMilestonesService.listMilestones(orgId, projectId);
      return c.json({ data: milestones });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  public static async create(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }

    const body = await c.req.json().catch(() => ({}));
    if (!body.name) {
      return c.json({ error: 'name is required' }, 400);
    }

    try {
      const milestone = await PortalMilestonesService.createMilestone(orgId, projectId, {
        name: body.name,
        description: body.description,
        status: body.status,
        startDate: body.startDate,
        endDate: body.endDate,
      });
      return c.json({ data: milestone }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async update(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const milestoneId = c.req.param('milestoneId');
    if (!orgId || !isUuid(orgId) || !isUuid(milestoneId)) {
      return c.json({ error: 'Valid orgId and milestoneId are required' }, 400);
    }

    const body = await c.req.json().catch(() => ({}));
    try {
      const milestone = await PortalMilestonesService.updateMilestone(orgId, milestoneId, body);
      return c.json({ data: milestone });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async remove(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const milestoneId = c.req.param('milestoneId');
    if (!orgId || !isUuid(orgId) || !isUuid(milestoneId)) {
      return c.json({ error: 'Valid orgId and milestoneId are required' }, 400);
    }

    try {
      const ok = await PortalMilestonesService.deleteMilestone(orgId, milestoneId);
      if (!ok) {
        return c.json({ error: 'Milestone not found or not deleted' }, 404);
      }
      return c.json({ success: true, message: 'Milestone deleted' });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }
}

