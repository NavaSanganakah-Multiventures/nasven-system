/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Activity Service (P3) · Rule 10, Rule 12, Rule 15, Rule 16 §6
 *
 * Two read-only surfaces for the client:
 *  - timeline: what happened, newest first, from portal_audit_log
 *  - summary:  what is open right now (projects, requests, intake, runs)
 *
 * Nothing here writes. Projection strips anything internal: no actor emails,
 * no reviewer ids, no cost or estimate fields.
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import { PortalAuditService, PortalAuditEntry } from './portal.audit.service';

export interface ActivityItem {
  id: string;
  action: string;
  title: string;
  projectId: string | null;
  status: string | null;
  by: 'CLIENT' | 'NASVEN' | 'SYSTEM';
  at: string;
}

const MAX_ITEMS = 100;

/** Client-safe label from the audit action, so the timeline reads like a sentence. */
function toLabel(action: string): string {
  const a = String(action || '').toUpperCase();
  const map: Record<string, string> = {
    PORTAL_MILESTONES_INSERT: 'A milestone was added',
    PORTAL_MILESTONES_UPDATE: 'A milestone was updated',
    PORTAL_MILESTONES_DELETE: 'A milestone was removed',
    PORTAL_TASKS_INSERT: 'A task was added',
    PORTAL_TASKS_UPDATE: 'A task moved or was updated',
    PORTAL_TASKS_DELETE: 'A task was removed',
    PORTAL_ISSUES_INSERT: 'An issue was reported',
    PORTAL_ISSUES_UPDATE: 'An issue was updated',
    PORTAL_ISSUES_DELETE: 'An issue was closed out',
    PORTAL_TIMELOGS_INSERT: 'Work hours were logged',
    PORTAL_TIMELOGS_UPDATE: 'Logged hours were corrected',
    PORTAL_TIMELOGS_DELETE: 'A work log was removed',
  };
  if (map[a]) return map[a];
  if (a.includes('PROJECT')) return 'A project was updated';
  if (a.includes('INTAKE')) return 'Intake details were submitted';
  if (a.includes('REQUEST') || a.includes('QUOTE')) return 'A request or quote moved';
  return 'An update was recorded';
}

function byWhom(entry: PortalAuditEntry): ActivityItem['by'] {
  if (entry.actorType === 'AGENT') return entry.actor === 'SYSTEM' ? 'SYSTEM' : 'NASVEN';
  const actorStr = String(entry.actor || '').toUpperCase();
  const meta = (entry.meta || {}) as Record<string, any>;
  if (
    actorStr.includes('NASVEN') ||
    actorStr === 'SUPERADMIN' ||
    actorStr.endsWith('@NASVEN.COM') ||
    actorStr.endsWith('@NAVASANGANAKAH.COM') ||
    meta.role === 'SUPERADMIN' ||
    meta.by === 'NASVEN'
  ) {
    return 'NASVEN';
  }
  return 'CLIENT';
}

export class PortalActivityService {
  public static async getTimeline(orgId: string, limit = 50): Promise<ActivityItem[]> {
    if (!isUuid(orgId)) throw new Error('[PORTAL-ACTIVITY] Invalid orgId');
    const num = Math.floor(Number(limit));
    const bounded = Math.min(Math.max(Number.isFinite(num) ? num : 50, 1), MAX_ITEMS);
    const rows = await PortalAuditService.listByOrg(orgId, bounded);

    return rows.map((entry) => {
      const meta = (entry.meta || {}) as Record<string, any>;
      return {
        id: entry.id,
        action: entry.action,
        title: toLabel(entry.action),
        projectId: typeof meta.project_id === 'string' ? meta.project_id : null,
        status: typeof meta.status === 'string' ? meta.status : null,
        by: byWhom(entry),
        at: entry.createdAt,
      };
    });
  }

  /** Counts only — the numbers a client actually asks about on a phone call. */
  public static async getSummary(orgId: string) {
    if (!isUuid(orgId)) throw new Error('[PORTAL-ACTIVITY] Invalid orgId');

    const [tableChecks, projects, tasks, runs] = await Promise.all([
      db.query<{ has_requests: boolean; has_intake: boolean }>(
        `SELECT 
           (to_regclass('portal_requests') IS NOT NULL) AS has_requests,
           (to_regclass('portal_intake_responses') IS NOT NULL) AS has_intake`
      ).catch(() => ({ rows: [{ has_requests: false, has_intake: false }] })),
      db.query<{ total: string; active: string }>(
        `SELECT COUNT(*) AS total,
                COUNT(*) FILTER (WHERE status = 'ACTIVE') AS active
         FROM portal_projects WHERE org_id = $1`,
        [orgId]
      ),
      db.query<{ total: string; done: string }>(
        `SELECT COUNT(*) AS total,
                COUNT(*) FILTER (WHERE status = 'DONE') AS done
         FROM portal_tasks WHERE org_id = $1`,
        [orgId]
      ),
      db.query<{ total: string }>(
        `SELECT COUNT(*) AS total FROM portal_runs WHERE org_id = $1`,
        [orgId]
      ),
    ]);

    const hasRequests = Boolean(tableChecks.rows[0]?.has_requests);
    const hasIntake = Boolean(tableChecks.rows[0]?.has_intake);

    const [requests, intake] = await Promise.all([
      hasRequests
        ? db.query<{ open: string; quoted: string }>(
            `SELECT COUNT(*) FILTER (WHERE status IN ('OPEN', 'QUOTED')) AS open,
                    COUNT(*) FILTER (WHERE status = 'QUOTED') AS quoted
             FROM portal_requests WHERE org_id = $1`,
            [orgId]
          ).catch(() => ({ rows: [{ open: '0', quoted: '0' }] }))
        : Promise.resolve({ rows: [{ open: '0', quoted: '0' }] }),
      hasIntake
        ? db.query<{ pending: string }>(
            `SELECT COUNT(*) FILTER (WHERE status = 'SUBMITTED') AS pending
             FROM portal_intake_responses WHERE org_id = $1`,
            [orgId]
          ).catch(() => ({ rows: [{ pending: '0' }] }))
        : Promise.resolve({ rows: [{ pending: '0' }] }),
    ]);

    const totalTasks = Number(tasks.rows[0]?.total || 0);
    const doneTasks = Number(tasks.rows[0]?.done || 0);

    return {
      projects: {
        total: Number(projects.rows[0]?.total || 0),
        active: Number(projects.rows[0]?.active || 0),
      },
      tasks: {
        total: totalTasks,
        done: doneTasks,
        percentDone: totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100),
      },
      requests: {
        open: Number(requests.rows[0]?.open || 0),
        awaitingYourApproval: Number(requests.rows[0]?.quoted || 0),
      },
      intake: { pendingReview: Number(intake.rows[0]?.pending || 0) },
      runs: { total: Number(runs.rows[0]?.total || 0), note: 'Deploy and backup triggers are SIMULATED until the execution plane exists.' },
    };
  }
}
