/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Milestones Service (Zoho Projects++ Milestones Engine)
 * Rule 10 (org_id + B-Tree), Rule 12 (< 250 lines), Rule 16
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import {
  MilestoneStatus,
  PortalMilestonePublic,
  PortalMilestoneRow,
  toPublicMilestone,
} from './portal.pm.types';

export class PortalMilestonesService {
  public static async listMilestones(
    orgId: string,
    projectId: string
  ): Promise<PortalMilestonePublic[]> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-MILESTONES] Invalid orgId or projectId');
    }

    const res = await db.query<
      PortalMilestoneRow & { total_tasks: string; completed_tasks: string }
    >(
      `SELECT m.id, m.org_id, m.project_id, m.name, m.description, m.status,
              m.start_date, m.end_date, m.created_at, m.updated_at,
              COUNT(t.id) as total_tasks,
              COUNT(CASE WHEN t.status = 'DONE' THEN 1 END) as completed_tasks
       FROM portal_milestones m
       LEFT JOIN portal_tasks t ON t.milestone_id = m.id AND t.org_id = m.org_id
       WHERE m.org_id = $1 AND m.project_id = $2
       GROUP BY m.id
       ORDER BY m.created_at ASC`,
      [orgId, projectId]
    );

    return res.rows.map((row) => ({
      ...toPublicMilestone(row),
      totalTasks: Number(row.total_tasks) || 0,
      completedTasks: Number(row.completed_tasks) || 0,
    }));
  }

  public static async createMilestone(
    orgId: string,
    projectId: string,
    data: {
      name: string;
      description?: string;
      status?: MilestoneStatus;
      startDate?: string | null;
      endDate?: string | null;
    }
  ): Promise<PortalMilestonePublic> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-MILESTONES] Invalid orgId or projectId');
    }
    const cleanName = (data.name || '').trim();
    if (!cleanName) {
      throw new Error('[PORTAL-MILESTONES] Milestone name is required');
    }

    const res = await db.query<PortalMilestoneRow>(
      `INSERT INTO portal_milestones (
         org_id, project_id, name, description, status, start_date, end_date
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        orgId,
        projectId,
        cleanName,
        data.description || null,
        data.status || 'ACTIVE',
        data.startDate || null,
        data.endDate || null,
      ]
    );

    return {
      ...toPublicMilestone(res.rows[0]),
      totalTasks: 0,
      completedTasks: 0,
    };
  }

  public static async updateMilestone(
    orgId: string,
    milestoneId: string,
    patch: {
      name?: string;
      description?: string;
      status?: MilestoneStatus;
      startDate?: string | null;
      endDate?: string | null;
    }
  ): Promise<PortalMilestonePublic> {
    if (!isUuid(orgId) || !isUuid(milestoneId)) {
      throw new Error('[PORTAL-MILESTONES] Invalid orgId or milestoneId');
    }

    const currentRes = await db.query<PortalMilestoneRow>(
      `SELECT * FROM portal_milestones WHERE org_id = $1 AND id = $2`,
      [orgId, milestoneId]
    );
    if (!currentRes.rows.length) {
      throw new Error('[PORTAL-MILESTONES] Milestone not found');
    }
    const cur = currentRes.rows[0];

    const name = patch.name !== undefined ? patch.name.trim() : cur.name;
    const desc = patch.description !== undefined ? patch.description : cur.description;
    const status = patch.status || cur.status;
    const startDate = patch.startDate !== undefined ? patch.startDate : cur.start_date;
    const endDate = patch.endDate !== undefined ? patch.endDate : cur.end_date;

    const res = await db.query<PortalMilestoneRow>(
      `UPDATE portal_milestones
       SET name = $1, description = $2, status = $3, start_date = $4, end_date = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $6 AND id = $7
       RETURNING *`,
      [name, desc, status, startDate, endDate, orgId, milestoneId]
    );

    return toPublicMilestone(res.rows[0]);
  }

  public static async deleteMilestone(orgId: string, milestoneId: string): Promise<boolean> {
    if (!isUuid(orgId) || !isUuid(milestoneId)) {
      throw new Error('[PORTAL-MILESTONES] Invalid orgId or milestoneId');
    }
    const res = await db.query(
      `DELETE FROM portal_milestones WHERE org_id = $1 AND id = $2`,
      [orgId, milestoneId]
    );
    return (res.rowCount ?? 0) > 0;
  }
}

