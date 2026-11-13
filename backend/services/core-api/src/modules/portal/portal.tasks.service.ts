/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Tasks Engine (Zoho Projects++ Sovereign Engine)
 * Rule 10 (org_id + B-Tree), Rule 12 (< 250 lines), Rule 16
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import {
  PortalTaskPublic,
  PortalTaskRow,
  TaskPriority,
  TaskStatus,
  toPublicTask,
} from './portal.pm.types';

const SELECT_TASK_COLS = `id, org_id, project_id, task_list_id, milestone_id, parent_task_id,
  title, description, priority, status, assignee_id, assignee_name, due_date,
  estimated_hours, tags, created_at, updated_at`;

export class PortalTasksService {
  public static async listTasks(
    orgId: string,
    projectId: string,
    filters?: { status?: string; milestoneId?: string; priority?: string }
  ): Promise<PortalTaskPublic[]> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or projectId');
    }

    let query = `SELECT ${SELECT_TASK_COLS} FROM portal_tasks WHERE org_id = $1 AND project_id = $2`;
    const params: any[] = [orgId, projectId];

    if (filters?.status) {
      params.push(filters.status);
      query += ` AND status = $${params.length}`;
    }
    if (filters?.milestoneId && isUuid(filters.milestoneId)) {
      params.push(filters.milestoneId);
      query += ` AND milestone_id = $${params.length}`;
    }
    if (filters?.priority) {
      params.push(filters.priority);
      query += ` AND priority = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC LIMIT 200`;

    const res = await db.query<PortalTaskRow>(query, params);
    return res.rows.map(toPublicTask);
  }

  public static async getTask(orgId: string, taskId: string): Promise<PortalTaskPublic | null> {
    if (!isUuid(orgId) || !isUuid(taskId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or taskId');
    }
    const res = await db.query<PortalTaskRow>(
      `SELECT ${SELECT_TASK_COLS} FROM portal_tasks WHERE org_id = $1 AND id = $2`,
      [orgId, taskId]
    );
    return res.rows.length ? toPublicTask(res.rows[0]) : null;
  }

  public static async createTask(
    orgId: string,
    projectId: string,
    data: {
      title: string;
      description?: string;
      priority?: TaskPriority;
      status?: TaskStatus;
      milestoneId?: string | null;
      taskListId?: string | null;
      parentTaskId?: string | null;
      assigneeId?: string | null;
      assigneeName?: string | null;
      dueDate?: string | null;
      estimatedHours?: number;
      tags?: string[];
    }
  ): Promise<PortalTaskPublic> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or projectId');
    }
    const cleanTitle = (data.title || '').trim();
    if (!cleanTitle) {
      throw new Error('[PORTAL-TASKS] Task title is required');
    }

    const res = await db.query<PortalTaskRow>(
      `INSERT INTO portal_tasks (
         org_id, project_id, title, description, priority, status,
         milestone_id, task_list_id, parent_task_id, assignee_id, assignee_name,
         due_date, estimated_hours, tags
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING ${SELECT_TASK_COLS}`,
      [
        orgId,
        projectId,
        cleanTitle,
        data.description || null,
        data.priority || 'MEDIUM',
        data.status || 'TODO',
        data.milestoneId || null,
        data.taskListId || null,
        data.parentTaskId || null,
        data.assigneeId || null,
        data.assigneeName || null,
        data.dueDate || null,
        data.estimatedHours || 0,
        data.tags || [],
      ]
    );

    return toPublicTask(res.rows[0]);
  }

  public static async updateTaskStatus(
    orgId: string,
    taskId: string,
    status: TaskStatus
  ): Promise<PortalTaskPublic> {
    if (!isUuid(orgId) || !isUuid(taskId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or taskId');
    }
    const res = await db.query<PortalTaskRow>(
      `UPDATE portal_tasks
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $2 AND id = $3
       RETURNING ${SELECT_TASK_COLS}`,
      [status, orgId, taskId]
    );
    if (!res.rows.length) {
      throw new Error('[PORTAL-TASKS] Task not found or unauthorized');
    }
    return toPublicTask(res.rows[0]);
  }

  public static async updateTask(
    orgId: string,
    taskId: string,
    patch: {
      title?: string;
      description?: string;
      priority?: TaskPriority;
      status?: TaskStatus;
      assigneeName?: string | null;
      dueDate?: string | null;
      estimatedHours?: number;
      tags?: string[];
    }
  ): Promise<PortalTaskPublic> {
    if (!isUuid(orgId) || !isUuid(taskId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or taskId');
    }
    const current = await this.getTask(orgId, taskId);
    if (!current) {
      throw new Error('[PORTAL-TASKS] Task not found');
    }

    const title = patch.title !== undefined ? patch.title.trim() : current.title;
    const desc = patch.description !== undefined ? patch.description : current.description;
    const priority = patch.priority || current.priority;
    const status = patch.status || current.status;
    const assigneeName = patch.assigneeName !== undefined ? patch.assigneeName : current.assigneeName;
    const dueDate = patch.dueDate !== undefined ? patch.dueDate : current.dueDate;
    const estimatedHours = patch.estimatedHours !== undefined ? patch.estimatedHours : current.estimatedHours;
    const tags = patch.tags || current.tags;

    const res = await db.query<PortalTaskRow>(
      `UPDATE portal_tasks
       SET title = $1, description = $2, priority = $3, status = $4,
           assignee_name = $5, due_date = $6, estimated_hours = $7, tags = $8,
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $9 AND id = $10
       RETURNING ${SELECT_TASK_COLS}`,
      [title, desc, priority, status, assigneeName, dueDate, estimatedHours, tags, orgId, taskId]
    );

    return toPublicTask(res.rows[0]);
  }

  public static async deleteTask(orgId: string, taskId: string): Promise<boolean> {
    if (!isUuid(orgId) || !isUuid(taskId)) {
      throw new Error('[PORTAL-TASKS] Invalid orgId or taskId');
    }
    const res = await db.query(
      `DELETE FROM portal_tasks WHERE org_id = $1 AND id = $2`,
      [orgId, taskId]
    );
    return (res.rowCount ?? 0) > 0;
  }
}

