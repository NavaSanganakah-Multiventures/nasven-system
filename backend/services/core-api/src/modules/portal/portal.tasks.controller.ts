/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Tasks Controller (Rule 16 §1, Rule 12 < 250 lines)
 */

import { Context } from 'hono';
import { PortalTasksService } from './portal.tasks.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';
import { TaskStatus } from './portal.pm.types';

export class PortalTasksController {
  public static async list(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const projectId = c.req.param('id');
    if (!orgId || !isUuid(orgId) || !isUuid(projectId)) {
      return c.json({ error: 'Valid orgId and projectId are required' }, 400);
    }

    try {
      const status = c.req.query('status');
      const milestoneId = c.req.query('milestoneId');
      const priority = c.req.query('priority');

      const tasks = await PortalTasksService.listTasks(orgId, projectId, {
        status,
        milestoneId,
        priority,
      });
      return c.json({ data: tasks });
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
    if (!body.title) {
      return c.json({ error: 'title is required' }, 400);
    }

    try {
      const task = await PortalTasksService.createTask(orgId, projectId, {
        title: body.title,
        description: body.description,
        priority: body.priority,
        status: body.status,
        milestoneId: body.milestoneId,
        taskListId: body.taskListId,
        parentTaskId: body.parentTaskId,
        assigneeId: body.assigneeId,
        assigneeName: body.assigneeName,
        dueDate: body.dueDate,
        estimatedHours: body.estimatedHours,
        tags: body.tags,
      });
      return c.json({ data: task }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async get(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const taskId = c.req.param('taskId');
    if (!orgId || !isUuid(orgId) || !isUuid(taskId)) {
      return c.json({ error: 'Valid orgId and taskId are required' }, 400);
    }

    try {
      const task = await PortalTasksService.getTask(orgId, taskId);
      if (!task) {
        return c.json({ error: 'Task not found' }, 404);
      }
      return c.json({ data: task });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }

  public static async updateStatus(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const taskId = c.req.param('taskId');
    if (!orgId || !isUuid(orgId) || !isUuid(taskId)) {
      return c.json({ error: 'Valid orgId and taskId are required' }, 400);
    }

    const body = await c.req.json().catch(() => ({}));
    const validStatuses: TaskStatus[] = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
    if (!validStatuses.includes(body.status)) {
      return c.json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` }, 400);
    }

    try {
      const task = await PortalTasksService.updateTaskStatus(orgId, taskId, body.status);
      return c.json({ data: task });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async update(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const taskId = c.req.param('taskId');
    if (!orgId || !isUuid(orgId) || !isUuid(taskId)) {
      return c.json({ error: 'Valid orgId and taskId are required' }, 400);
    }

    const body = await c.req.json().catch(() => ({}));
    try {
      const task = await PortalTasksService.updateTask(orgId, taskId, body);
      return c.json({ data: task });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async remove(c: Context) {
    const orgId = resolvePortalOrgId(c);
    const taskId = c.req.param('taskId');
    if (!orgId || !isUuid(orgId) || !isUuid(taskId)) {
      return c.json({ error: 'Valid orgId and taskId are required' }, 400);
    }

    try {
      const ok = await PortalTasksService.deleteTask(orgId, taskId);
      if (!ok) {
        return c.json({ error: 'Task not found or not deleted' }, 404);
      }
      return c.json({ success: true, message: 'Task deleted' });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }
}

