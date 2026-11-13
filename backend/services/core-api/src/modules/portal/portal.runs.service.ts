/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Runs Service (Rule 16 §9, §11.2; Rule 17 §5)
 *
 * HONESTY CONTRACT (v3.0 — 13 November 2026):
 * Nothing in this file deploys, migrates or backs up anything. Until the
 * execution plane is wired (queue + heavy worker + provider adapters), a
 * trigger records a run with status 'SIMULATED' and says so in the log, the
 * error field and the audit trail.
 *
 * A run is never marked 'COMPLETED' here. Completion requires evidence
 * (commit SHA + provider deployment id + reachable URL + log) and is guarded by
 * `assertRunCompletable()` in portal.runs.evidence.ts.
 */

import { db } from '../../core/db/pool';
import {
  PortalRunKind,
  PortalRunPublic,
  PortalRunRow,
  isUuid,
  toPublicRun,
} from './portal.types';
import { PortalProjectsService } from './portal.projects.service';
import { PortalAuditService } from './portal.audit.service';
import { executionPlaneEnabled, SIMULATED_RUN_REASON } from './portal.runs.plane';

const SELECT_RUN_COLS = `id, org_id, project_id, kind, status, started_at,
  finished_at, log_ref, error, created_at`;

/** Steps the execution plane will perform once it exists (Rule 17 §5.4). */
const PLANNED_STEPS: Record<PortalRunKind, string[]> = {
  DEPLOY: ['fetch', 'install', 'build', 'upload', 'activate', 'verify'],
  MIGRATE: ['plan', 'apply-pending-files', 'verify-schema'],
  BACKUP: ['snapshot', 'encrypt', 'store', 'verify-restore'],
};

interface SimulatedRunInput {
  orgId: string;
  projectId: string;
  projectName: string;
  kind: PortalRunKind;
  actor: string;
  actorType: 'HUMAN' | 'AGENT';
}

export class PortalRunsService {
  /** Lists job execution history for a tenant, optionally filtered by project. */
  public static async listRuns(
    orgId: string,
    projectId?: string,
    limit = 50
  ): Promise<PortalRunPublic[]> {
    if (!isUuid(orgId)) {
      throw new Error('[PORTAL-RUNS] Invalid orgId format');
    }
    const bounded = Math.min(Math.max(Number(limit) || 50, 1), 100);

    let query = `SELECT ${SELECT_RUN_COLS} FROM portal_runs WHERE org_id = $1`;
    const params: unknown[] = [orgId];

    if (projectId) {
      if (!isUuid(projectId)) {
        throw new Error('[PORTAL-RUNS] Invalid projectId format');
      }
      query += ` AND project_id = $2`;
      params.push(projectId);
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1}`;
    params.push(bounded);

    const res = await db.query<PortalRunRow>(query, params);
    return res.rows.map(toPublicRun);
  }

  /** Retrieves a specific run by ID. */
  public static async getRun(orgId: string, runId: string): Promise<PortalRunPublic | null> {
    if (!isUuid(orgId) || !isUuid(runId)) {
      throw new Error('[PORTAL-RUNS] Invalid orgId or runId format');
    }
    const res = await db.query<PortalRunRow>(
      `SELECT ${SELECT_RUN_COLS} FROM portal_runs WHERE org_id = $1 AND id = $2`,
      [orgId, runId]
    );
    return res.rows.length ? toPublicRun(res.rows[0]) : null;
  }

  /** Dispatches a DEPLOY run. Records SIMULATED until the plane exists. */
  public static async triggerDeploy(
    orgId: string,
    projectId: string,
    actor = 'SUPERADMIN',
    actorType: 'HUMAN' | 'AGENT' = 'HUMAN'
  ): Promise<PortalRunPublic> {
    return this.recordRun('DEPLOY', { orgId, projectId, actor, actorType });
  }

  /** Dispatches a MIGRATE run. Records SIMULATED until the plane exists. */
  public static async triggerMigrate(
    orgId: string,
    projectId: string,
    actor = 'SUPERADMIN',
    actorType: 'HUMAN' | 'AGENT' = 'HUMAN'
  ): Promise<PortalRunPublic> {
    return this.recordRun('MIGRATE', { orgId, projectId, actor, actorType });
  }

  /** Dispatches a BACKUP run. Records SIMULATED until the plane exists. */
  public static async triggerBackup(
    orgId: string,
    projectId: string,
    actor = 'SUPERADMIN',
    actorType: 'HUMAN' | 'AGENT' = 'HUMAN'
  ): Promise<PortalRunPublic> {
    return this.recordRun('BACKUP', { orgId, projectId, actor, actorType });
  }

  /**
   * The one place a run is created. With the plane switched off it records an
   * honest SIMULATED run; with the plane switched on it refuses, because no
   * adapter is registered yet and pretending would be worse than failing.
   */
  private static async recordRun(
    kind: PortalRunKind,
    input: Omit<SimulatedRunInput, 'kind' | 'projectName'>
  ): Promise<PortalRunPublic> {
    const { orgId, projectId, actor, actorType } = input;

    const project = await PortalProjectsService.getById(orgId, projectId);
    if (!project) {
      throw new Error('[PORTAL-RUNS] Project not found');
    }

    if (executionPlaneEnabled()) {
      throw new Error(
        '[PORTAL-RUNS] PORTAL_EXECUTION_PLANE_ENABLED=1 but no provider adapter is registered. Refusing to fake a run (Rule 17 §5.1).'
      );
    }

    const logRef = [
      `SIMULATED ${kind} — nothing was deployed, migrated or backed up.`,
      `Project: ${project.name} (${projectId})`,
      `Target: ${project.targetType} / ${project.hostingRef || project.domain}`,
      `Reason: ${SIMULATED_RUN_REASON}`,
      `Planned steps (not executed): ${PLANNED_STEPS[kind].join(' -> ')}`,
      `Actor: ${actor} (${actorType})`,
      `Recorded at: ${new Date().toISOString()}`,
    ].join('\n');

    const res = await db.query<PortalRunRow>(
      `INSERT INTO portal_runs (org_id, project_id, kind, status, started_at, finished_at, log_ref, error)
       VALUES ($1, $2, $3, 'SIMULATED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, $4, $5)
       RETURNING ${SELECT_RUN_COLS}`,
      [orgId, projectId, kind, logRef, SIMULATED_RUN_REASON]
    );
    const run = res.rows[0];

    await PortalAuditService.record({
      orgId,
      actor,
      actorType,
      action: `PORTAL_${kind}_SIMULATED`,
      target: `project:${projectId}`,
      meta: {
        runId: run.id,
        project: project.name,
        targetType: project.targetType,
        reason: SIMULATED_RUN_REASON,
      },
    });

    return toPublicRun(run);
  }
}
