/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Project Management Types (Zoho Projects++)
 * Milestones, Tasks, Issues, and Timelogs (Rule 16, Rule 12 < 250 lines)
 */

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type IssueSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR' | 'ENHANCEMENT';
export type IssueStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'CLOSED';
export type MilestoneStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED';

export interface PortalMilestoneRow {
  id: string;
  org_id: string;
  project_id: string;
  name: string;
  description: string | null;
  status: MilestoneStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface PortalMilestonePublic {
  id: string;
  orgId: string;
  projectId: string;
  name: string;
  description: string | null;
  status: MilestoneStatus;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  updatedAt: string;
  totalTasks?: number;
  completedTasks?: number;
}

export interface PortalTaskRow {
  id: string;
  org_id: string;
  project_id: string;
  task_list_id: string | null;
  milestone_id: string | null;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assignee_id: string | null;
  assignee_name: string | null;
  due_date: string | null;
  estimated_hours: number | string | null;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface PortalTaskPublic {
  id: string;
  orgId: string;
  projectId: string;
  taskListId: string | null;
  milestoneId: string | null;
  parentTaskId: string | null;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: string | null;
  estimatedHours: number;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PortalIssueRow {
  id: string;
  org_id: string;
  project_id: string;
  task_id: string | null;
  title: string;
  description: string | null;
  severity: IssueSeverity;
  status: IssueStatus;
  reported_by: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface PortalIssuePublic {
  id: string;
  orgId: string;
  projectId: string;
  taskId: string | null;
  title: string;
  description: string | null;
  severity: IssueSeverity;
  status: IssueStatus;
  reportedBy: string | null;
  assignedTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortalTimelogRow {
  id: string;
  org_id: string;
  project_id: string;
  task_id: string | null;
  user_id: string | null;
  user_name: string | null;
  log_date: string;
  hours: number | string;
  is_billable: boolean;
  notes: string | null;
  created_at: string;
}

export interface PortalTimelogPublic {
  id: string;
  orgId: string;
  projectId: string;
  taskId: string | null;
  userId: string | null;
  userName: string | null;
  logDate: string;
  hours: number;
  isBillable: boolean;
  notes: string | null;
  createdAt: string;
}

export function toPublicMilestone(row: PortalMilestoneRow): PortalMilestonePublic {
  return {
    id: row.id,
    orgId: row.org_id,
    projectId: row.project_id,
    name: row.name,
    description: row.description,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicTask(row: PortalTaskRow): PortalTaskPublic {
  return {
    id: row.id,
    orgId: row.org_id,
    projectId: row.project_id,
    taskListId: row.task_list_id,
    milestoneId: row.milestone_id,
    parentTaskId: row.parent_task_id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    status: row.status,
    assigneeId: row.assignee_id,
    assigneeName: row.assignee_name,
    dueDate: row.due_date,
    estimatedHours: Number(row.estimated_hours) || 0,
    tags: row.tags || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicIssue(row: PortalIssueRow): PortalIssuePublic {
  return {
    id: row.id,
    orgId: row.org_id,
    projectId: row.project_id,
    taskId: row.task_id,
    title: row.title,
    description: row.description,
    severity: row.severity,
    status: row.status,
    reportedBy: row.reported_by,
    assignedTo: row.assigned_to,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPublicTimelog(row: PortalTimelogRow): PortalTimelogPublic {
  return {
    id: row.id,
    orgId: row.org_id,
    projectId: row.project_id,
    taskId: row.task_id,
    userId: row.user_id,
    userName: row.user_name,
    logDate: row.log_date,
    hours: Number(row.hours) || 0,
    isBillable: row.is_billable,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

