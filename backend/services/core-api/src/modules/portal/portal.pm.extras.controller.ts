/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Issues & Timelogs Controller (Rule 16 §1, Rule 12 < 250 lines)
 */

import { Context } from 'hono';
import { PortalPmExtrasService } from './portal.pm.extras.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

export class PortalPmExtrasController {
  /* ================= ISSUES ================= */

  public static async listIssues(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }
    try {
      const status = c.req.query('status');
      const issues = await PortalPmExtrasService.listIssues(orgId, projectId, status);
      return c.json({ data: issues });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  public static async createIssue(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }
    const body = await c.req.json().catch(() => ({}));
    if (!body.title) {
      return c.json({ error: 'title is required' }, 400);
    }
    try {
      const issue = await PortalPmExtrasService.createIssue(orgId, projectId, body);
      return c.json({ data: issue }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async updateIssue(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const issueId = c.req.param('issueId');
    if (!orgId || !isUuid(orgId) || !isUuid(issueId)) {
      return c.json({ error: 'Valid orgId and issueId are required' }, 400);
    }
    const body = await c.req.json().catch(() => ({}));
    try {
      const issue = await PortalPmExtrasService.updateIssue(orgId, issueId, body);
      return c.json({ data: issue });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async deleteIssue(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const issueId = c.req.param('issueId');
    if (!orgId || !isUuid(orgId) || !isUuid(issueId)) {
      return c.json({ error: 'Valid orgId and issueId are required' }, 400);
    }
    try {
      const ok = await PortalPmExtrasService.deleteIssue(orgId, issueId);
      if (!ok) return c.json({ error: 'Issue not found' }, 404);
      return c.json({ success: true, message: 'Issue deleted' });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  /* ================= TIMELOGS ================= */

  public static async listTimelogs(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }
    try {
      const result = await PortalPmExtrasService.listTimelogs(orgId, projectId);
      return c.json({ data: result.timelogs, summary: result.summary });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  public static async createTimelog(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }
    const body = await c.req.json().catch(() => ({}));
    if (!body.hours) {
      return c.json({ error: 'hours is required' }, 400);
    }
    try {
      const log = await PortalPmExtrasService.createTimelog(orgId, projectId, body);
      return c.json({ data: log }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async deleteTimelog(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const timelogId = c.req.param('timelogId');
    if (!orgId || !isUuid(orgId) || !isUuid(timelogId)) {
      return c.json({ error: 'Valid orgId and timelogId are required' }, 400);
    }
    try {
      const ok = await PortalPmExtrasService.deleteTimelog(orgId, timelogId);
      if (!ok) return c.json({ error: 'Timelog not found' }, 404);
      return c.json({ success: true, message: 'Timelog deleted' });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }
}

