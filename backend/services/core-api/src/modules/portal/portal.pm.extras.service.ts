/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Issues & Timelogs Service (Zoho Projects++ Suite)
 * Rule 10 (org_id + B-Tree), Rule 12 (< 250 lines), Rule 16
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import {
  IssueSeverity,
  IssueStatus,
  PortalIssuePublic,
  PortalIssueRow,
  PortalTimelogPublic,
  PortalTimelogRow,
  toPublicIssue,
  toPublicTimelog,
} from './portal.pm.types';

export class PortalPmExtrasService {
  /* ================= ISSUES (BUGS) ================= */

  public static async listIssues(
    orgId: string,
    projectId: string,
    status?: string
  ): Promise<PortalIssuePublic[]> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-ISSUES] Invalid orgId or projectId');
    }
    let query = `SELECT * FROM portal_issues WHERE org_id = $1 AND project_id = $2`;
    const params: any[] = [orgId, projectId];
    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    query += ` ORDER BY created_at DESC LIMIT 100`;
    const res = await db.query<PortalIssueRow>(query, params);
    return res.rows.map(toPublicIssue);
  }

  public static async createIssue(
    orgId: string,
    projectId: string,
    data: {
      title: string;
      description?: string;
      severity?: IssueSeverity;
      status?: IssueStatus;
      taskId?: string | null;
      reportedBy?: string | null;
      assignedTo?: string | null;
    }
  ): Promise<PortalIssuePublic> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-ISSUES] Invalid orgId or projectId');
    }
    const cleanTitle = (data.title || '').trim();
    if (!cleanTitle) {
      throw new Error('[PORTAL-ISSUES] Issue title is required');
    }

    const res = await db.query<PortalIssueRow>(
      `INSERT INTO portal_issues (
         org_id, project_id, title, description, severity, status, task_id, reported_by, assigned_to
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        orgId,
        projectId,
        cleanTitle,
        data.description || null,
        data.severity || 'MEDIUM',
        data.status || 'OPEN',
        data.taskId || null,
        data.reportedBy || null,
        data.assignedTo || null,
      ]
    );
    return toPublicIssue(res.rows[0]);
  }

  public static async updateIssue(
    orgId: string,
    issueId: string,
    patch: {
      title?: string;
      description?: string;
      severity?: IssueSeverity;
      status?: IssueStatus;
      assignedTo?: string | null;
    }
  ): Promise<PortalIssuePublic> {
    if (!isUuid(orgId) || !isUuid(issueId)) {
      throw new Error('[PORTAL-ISSUES] Invalid orgId or issueId');
    }
    const curRes = await db.query<PortalIssueRow>(
      `SELECT * FROM portal_issues WHERE org_id = $1 AND id = $2`,
      [orgId, issueId]
    );
    if (!curRes.rows.length) {
      throw new Error('[PORTAL-ISSUES] Issue not found');
    }
    const cur = curRes.rows[0];

    const title = patch.title !== undefined ? patch.title.trim() : cur.title;
    const desc = patch.description !== undefined ? patch.description : cur.description;
    const severity = patch.severity || cur.severity;
    const status = patch.status || cur.status;
    const assignedTo = patch.assignedTo !== undefined ? patch.assignedTo : cur.assigned_to;

    const res = await db.query<PortalIssueRow>(
      `UPDATE portal_issues
       SET title = $1, description = $2, severity = $3, status = $4, assigned_to = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $6 AND id = $7
       RETURNING *`,
      [title, desc, severity, status, assignedTo, orgId, issueId]
    );
    return toPublicIssue(res.rows[0]);
  }

  public static async deleteIssue(orgId: string, issueId: string): Promise<boolean> {
    if (!isUuid(orgId) || !isUuid(issueId)) {
      throw new Error('[PORTAL-ISSUES] Invalid orgId or issueId');
    }
    const res = await db.query(`DELETE FROM portal_issues WHERE org_id = $1 AND id = $2`, [
      orgId,
      issueId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }

  /* ================= TIMELOGS (TIMESHEETS) ================= */

  public static async listTimelogs(
    orgId: string,
    projectId: string
  ): Promise<{ timelogs: PortalTimelogPublic[]; summary: { totalHours: number; billableHours: number } }> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-TIMELOGS] Invalid orgId or projectId');
    }
    const res = await db.query<PortalTimelogRow>(
      `SELECT * FROM portal_timelogs WHERE org_id = $1 AND project_id = $2
       ORDER BY log_date DESC, created_at DESC LIMIT 200`,
      [orgId, projectId]
    );
    const timelogs = res.rows.map(toPublicTimelog);

    let totalHours = 0;
    let billableHours = 0;
    for (const t of timelogs) {
      totalHours += t.hours;
      if (t.isBillable) billableHours += t.hours;
    }

    return {
      timelogs,
      summary: {
        totalHours: Math.round(totalHours * 100) / 100,
        billableHours: Math.round(billableHours * 100) / 100,
      },
    };
  }

  public static async createTimelog(
    orgId: string,
    projectId: string,
    data: {
      taskId?: string | null;
      userId?: string | null;
      userName?: string | null;
      logDate?: string;
      hours: number;
      isBillable?: boolean;
      notes?: string;
    }
  ): Promise<PortalTimelogPublic> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-TIMELOGS] Invalid orgId or projectId');
    }
    const hours = Number(data.hours) || 0;
    if (hours <= 0) {
      throw new Error('[PORTAL-TIMELOGS] Hours must be greater than 0');
    }

    const res = await db.query<PortalTimelogRow>(
      `INSERT INTO portal_timelogs (
         org_id, project_id, task_id, user_id, user_name, log_date, hours, is_billable, notes
       ) VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE), $7, $8, $9)
       RETURNING *`,
      [
        orgId,
        projectId,
        data.taskId || null,
        data.userId || null,
        data.userName || null,
        data.logDate || null,
        hours,
        data.isBillable ?? true,
        data.notes || null,
      ]
    );
    return toPublicTimelog(res.rows[0]);
  }

  public static async deleteTimelog(orgId: string, timelogId: string): Promise<boolean> {
    if (!isUuid(orgId) || !isUuid(timelogId)) {
      throw new Error('[PORTAL-TIMELOGS] Invalid orgId or timelogId');
    }
    const res = await db.query(`DELETE FROM portal_timelogs WHERE org_id = $1 AND id = $2`, [
      orgId,
      timelogId,
    ]);
    return (res.rowCount ?? 0) > 0;
  }
}

