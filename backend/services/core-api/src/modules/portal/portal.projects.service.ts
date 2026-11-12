/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Projects Service (Rule 16 §2, Rule 10 §1)
 *
 * Manages client projects across Cloudflare Pages and NASVEN VPS.
 * Automatically links repository, hosting target, and domain.
 * Records every project lifecycle event in portal_audit_log.
 */

import { db } from '../../core/db/pool';
import {
  CreateProjectInput,
  PortalProjectPublic,
  PortalProjectRow,
  isUuid,
  toPublicProject,
} from './portal.types';
import { PortalConnectionsService } from './portal.connections.service';
import { PortalCloudflareService } from './portal.cloudflare.service';
import { PortalAuditService } from './portal.audit.service';

const SELECT_PROJECT_COLS = `id, org_id, name, target_type, repo_full_name,
  hosting_ref, db_ref, domain, status, created_at`;

export class PortalProjectsService {
  /**
   * Lists all projects of a client organization (bounded, Rule 10 §1.3).
   */
  public static async listByOrg(orgId: string, limit = 50): Promise<PortalProjectPublic[]> {
    if (!isUuid(orgId)) {
      throw new Error('[PORTAL-PROJECTS] Invalid orgId format');
    }
    const bounded = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const res = await db.query<PortalProjectRow>(
      `SELECT ${SELECT_PROJECT_COLS} FROM portal_projects
       WHERE org_id = $1
       ORDER BY created_at DESC
       LIMIT $2`,
      [orgId, bounded]
    );
    return res.rows.map(toPublicProject);
  }

  /**
   * Fetches a single project by ID and tenant org.
   */
  public static async getById(
    orgId: string,
    projectId: string
  ): Promise<PortalProjectPublic | null> {
    if (!isUuid(orgId) || !isUuid(projectId)) {
      throw new Error('[PORTAL-PROJECTS] Invalid orgId or projectId format');
    }
    const res = await db.query<PortalProjectRow>(
      `SELECT ${SELECT_PROJECT_COLS} FROM portal_projects
       WHERE org_id = $1 AND id = $2`,
      [orgId, projectId]
    );
    return res.rows.length ? toPublicProject(res.rows[0]) : null;
  }

  /**
   * One-job project creation: links repository, provisions target, attaches domain.
   */
  public static async createProject(
    input: CreateProjectInput,
    actor = 'SUPERADMIN',
    actorType: 'HUMAN' | 'AGENT' = 'HUMAN'
  ): Promise<PortalProjectPublic> {
    if (!isUuid(input.orgId)) {
      throw new Error('[PORTAL-PROJECTS] Invalid orgId format');
    }
    const cleanName = (input.name || '').trim();
    const cleanDomain = (input.domain || '').trim().toLowerCase();
    const cleanRepo = (input.repoFullName || '').trim();

    if (!cleanName || !cleanDomain || !cleanRepo) {
      throw new Error('[PORTAL-PROJECTS] Name, domain and repoFullName are required');
    }

    if (!['cloudflare_pages', 'nasven_vps'].includes(input.targetType)) {
      throw new Error('[PORTAL-PROJECTS] Invalid targetType');
    }

    // Check unique domain per org
    const existing = await db.query(
      `SELECT id FROM portal_projects WHERE org_id = $1 AND domain = $2`,
      [input.orgId, cleanDomain]
    );
    if (existing.rows.length > 0) {
      throw new Error(`[PORTAL-PROJECTS] Domain '${cleanDomain}' is already bound to a project`);
    }

    let hostingRef = input.hostingRef || null;

    // Cloudflare Pages target provisioning
    if (input.targetType === 'cloudflare_pages') {
      const conn = await PortalConnectionsService.getByProvider(input.orgId, 'cloudflare');
      if (!conn || conn.status !== 'ACTIVE') {
        throw new Error(
          '[PORTAL-PROJECTS] Active Cloudflare connection is required for cloudflare_pages target'
        );
      }

      const token = await PortalConnectionsService.revealSecret(input.orgId, 'cloudflare');
      const accountId = conn.externalId;

      if (!accountId) {
        throw new Error('[PORTAL-PROJECTS] Cloudflare connection missing accountId external_id');
      }

      try {
        const pagesProj = await PortalCloudflareService.createPagesProject(
          token,
          accountId,
          cleanName
        );
        hostingRef = pagesProj.subdomain;

        await PortalCloudflareService.attachCustomDomain(
          token,
          accountId,
          pagesProj.name,
          cleanDomain
        );
      } catch (err: any) {
        throw new Error(`[PORTAL-PROJECTS] Cloudflare provisioning failed: ${err.message}`);
      }
    } else {
      hostingRef = hostingRef || 'nasven-caddy-proxy';
    }

    // Insert project into database
    const res = await db.query<PortalProjectRow>(
      `INSERT INTO portal_projects
         (org_id, name, target_type, repo_full_name, hosting_ref, db_ref, domain, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACTIVE')
       RETURNING ${SELECT_PROJECT_COLS}`,
      [
        input.orgId,
        cleanName,
        input.targetType,
        cleanRepo,
        hostingRef,
        input.dbRef || null,
        cleanDomain,
      ]
    );

    const created = toPublicProject(res.rows[0]);

    // Record immutable audit event
    await PortalAuditService.record({
      orgId: input.orgId,
      actor,
      actorType,
      action: 'PORTAL_PROJECT_CREATED',
      target: `project:${created.id}`,
      meta: {
        name: created.name,
        targetType: created.targetType,
        domain: created.domain,
        hostingRef: created.hostingRef,
      },
    });

    return created;
  }

  /**
   * Deletes a project and logs the audit event.
   */
  public static async deleteProject(
    orgId: string,
    projectId: string,
    actor = 'SUPERADMIN',
    actorType: 'HUMAN' | 'AGENT' = 'HUMAN'
  ): Promise<boolean> {
    const proj = await this.getById(orgId, projectId);
    if (!proj) {
      throw new Error('[PORTAL-PROJECTS] Project not found');
    }

    await db.query(`DELETE FROM portal_projects WHERE org_id = $1 AND id = $2`, [
      orgId,
      projectId,
    ]);

    await PortalAuditService.record({
      orgId,
      actor,
      actorType,
      action: 'PORTAL_PROJECT_DELETED',
      target: `project:${projectId}`,
      meta: { name: proj.name, domain: proj.domain },
    });

    return true;
  }
}
