/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Sites — data access only (no business rules here).
 * Rule 06 §3.3: this module imports from core/ only, never from another module.
 */

import { db } from '../../core/db/pool';

export interface TenantSiteRow {
  id: string;
  org_id: string;
  slug: string;
  custom_domain: string | null;
  display_name: string;
  theme: string;
  content: Record<string, unknown>;
  status: string;
  is_verified: boolean;
  published_at: string | null;
}

export interface Entitlement {
  active: boolean;
  planSlug: string | null;
  allowsPublish: boolean;
  periodEnd: string | null;
}

export class TenantSitesStore {
  static async findPublishedBySlug(slug: string): Promise<TenantSiteRow | null> {
    const res = await db.query(
      `SELECT id, org_id, slug, custom_domain, display_name, theme, content,
              status, is_verified, published_at
         FROM ts_tenant_sites
        WHERE slug = $1 AND status = 'PUBLISHED'
        LIMIT 1`,
      [slug]
    );
    return (res.rows[0] as TenantSiteRow) || null;
  }

  static async findByOrg(orgId: string): Promise<TenantSiteRow | null> {
    const res = await db.query(
      `SELECT id, org_id, slug, custom_domain, display_name, theme, content,
              status, is_verified, published_at
         FROM ts_tenant_sites
        WHERE org_id = $1
        LIMIT 1`,
      [orgId]
    );
    return (res.rows[0] as TenantSiteRow) || null;
  }

  static async findBySlug(slug: string): Promise<TenantSiteRow | null> {
    const res = await db.query(
      `SELECT id, org_id, slug, custom_domain, display_name, theme, content,
              status, is_verified, published_at
         FROM ts_tenant_sites
        WHERE slug = $1
        LIMIT 1`,
      [slug]
    );
    return (res.rows[0] as TenantSiteRow) || null;
  }

  static async updateDraft(
    siteId: string,
    orgId: string,
    patch: { displayName?: string; theme?: string; content?: Record<string, unknown> }
  ): Promise<TenantSiteRow | null> {
    const res = await db.query(
      `UPDATE ts_tenant_sites
          SET display_name = COALESCE($3, display_name),
              theme = COALESCE($4, theme),
              content = COALESCE($5::jsonb, content),
              status = CASE WHEN status = 'PUBLISHED' THEN 'PENDING_REVIEW' ELSE status END,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND org_id = $2
        RETURNING id, org_id, slug, custom_domain, display_name, theme, content,
                  status, is_verified, published_at`,
      [
        siteId,
        orgId,
        patch.displayName ?? null,
        patch.theme ?? null,
        patch.content ? JSON.stringify(patch.content) : null,
      ]
    );
    return (res.rows[0] as TenantSiteRow) || null;
  }

  static async addRevision(
    siteId: string,
    content: Record<string, unknown>,
    theme: string,
    createdBy: string
  ): Promise<void> {
    await db.query(
      `INSERT INTO ts_site_revisions (site_id, revision_no, content, theme, created_by)
       SELECT $1,
              COALESCE(MAX(revision_no), 0) + 1,
              $2::jsonb, $3, $4
         FROM ts_site_revisions
        WHERE site_id = $1`,
      [siteId, JSON.stringify(content), theme, createdBy]
    );
  }

  static async setStatus(siteId: string, status: string): Promise<void> {
    await db.query(
      `UPDATE ts_tenant_sites
          SET status = $2,
              published_at = CASE WHEN $2 = 'PUBLISHED' THEN CURRENT_TIMESTAMP ELSE published_at END,
              updated_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [siteId, status]
    );
  }

  static async enqueue(siteId: string, requestedBy: string): Promise<string> {
    const res = await db.query(
      `INSERT INTO ts_publish_queue (site_id, requested_by, state)
       VALUES ($1, $2, 'QUEUED')
       RETURNING id`,
      [siteId, requestedBy]
    );
    return res.rows[0].id as string;
  }

  static async listQueue(state = 'QUEUED'): Promise<unknown[]> {
    const res = await db.query(
      `SELECT q.id, q.site_id, q.state, q.created_at, s.slug, s.display_name, s.status
         FROM ts_publish_queue q
         JOIN ts_tenant_sites s ON s.id = q.site_id
        WHERE q.state = $1
        ORDER BY q.created_at ASC
        LIMIT 200`,
      [state]
    );
    return res.rows;
  }

  static async findQueueItem(id: string): Promise<{ id: string; site_id: string; state: string } | null> {
    const res = await db.query(
      `SELECT id, site_id, state FROM ts_publish_queue WHERE id = $1 LIMIT 1`,
      [id]
    );
    return (res.rows[0] as { id: string; site_id: string; state: string }) || null;
  }

  static async closeQueueItem(
    id: string,
    state: 'APPROVED' | 'REJECTED',
    reviewedBy: string,
    notes: string | null
  ): Promise<void> {
    await db.query(
      `UPDATE ts_publish_queue
          SET state = $2, reviewed_by = $3, review_notes = $4, reviewed_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [id, state, reviewedBy, notes]
    );
  }

  static async entitlementForOrg(orgId: string): Promise<Entitlement | null> {
    const res = await db.query(
      `SELECT p.slug AS plan_slug, p.features, s.status, s.current_period_end
         FROM organization_subscriptions s
         JOIN subscription_plans p ON p.plan_id = s.plan_id
        WHERE s.org_id = $1
          AND s.status IN ('ACTIVE', 'TRIAL')
          AND p.module_scope IN ('TENANT_SITES', 'ALL_IN_ONE')
        ORDER BY s.created_at DESC
        LIMIT 1`,
      [orgId]
    );
    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    const features = (row.features || {}) as Record<string, unknown>;
    return {
      active: row.status === 'ACTIVE' || row.status === 'TRIAL',
      planSlug: row.plan_slug,
      allowsPublish: features.tenant_site_publish === true,
      periodEnd: row.current_period_end || null,
    };
  }
}
