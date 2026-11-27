/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Tenant Sites — public / console / ops handlers.
 * Org context comes ONLY from the verified JWT, never from a header or body.
 */

import { Context } from 'hono';
import { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { TenantSitesStore } from './tenant-sites.store';
import { evaluatePublishGate } from './tenant-sites.gate';

function orgIdOf(c: Context): string | null {
  const user: AuthenticatedUser | undefined = c.get('user');
  return user?.orgId ?? null;
}

function fail(c: Context, status: 400 | 401 | 403 | 404 | 409, code: string, message: string) {
  return c.json({ success: false, error: { code, message } }, status);
}

export class TenantSitesController {
  /** Public renderer read path — published sites only. */
  static async getPublicSite(c: Context) {
    const slug = (c.req.param('slug') || '').toLowerCase();
    if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(slug)) {
      return fail(c, 400, 'INVALID_SLUG', 'Invalid site slug.');
    }
    const site = await TenantSitesStore.findPublishedBySlug(slug);
    if (!site) return fail(c, 404, 'SITE_NOT_FOUND', 'No published site at this address.');

    return c.json({
      success: true,
      data: {
        slug: site.slug,
        displayName: site.display_name,
        theme: site.theme,
        content: site.content,
        publishedAt: site.published_at,
      },
    });
  }

  static async getConsoleSite(c: Context) {
    const orgId = orgIdOf(c);
    if (!orgId) return fail(c, 401, 'UNAUTHORIZED', 'Organization context required.');

    const site = await TenantSitesStore.findByOrg(orgId);
    if (!site) return fail(c, 404, 'SITE_NOT_FOUND', 'No site exists for this organization yet.');

    const entitlement = await TenantSitesStore.entitlementForOrg(orgId);
    return c.json({ success: true, data: { site, entitlement } });
  }

  static async updateConsoleSite(c: Context) {
    const orgId = orgIdOf(c);
    const user: AuthenticatedUser | undefined = c.get('user');
    if (!orgId || !user) return fail(c, 401, 'UNAUTHORIZED', 'Organization context required.');

    const body = (await c.req.json().catch(() => null)) as
      | { displayName?: string; theme?: string; content?: Record<string, unknown> }
      | null;
    if (!body) return fail(c, 400, 'INVALID_BODY', 'A JSON body is required.');

    const site = await TenantSitesStore.findByOrg(orgId);
    if (!site) return fail(c, 404, 'SITE_NOT_FOUND', 'No site exists for this organization yet.');

    const updated = await TenantSitesStore.updateDraft(site.id, orgId, body);
    if (!updated) return fail(c, 404, 'SITE_NOT_FOUND', 'No site exists for this organization yet.');

    if (body.content) {
      await TenantSitesStore.addRevision(updated.id, body.content, updated.theme, user.userId);
    }

    return c.json({ success: true, data: updated });
  }

  static async requestPublish(c: Context) {
    const orgId = orgIdOf(c);
    const user: AuthenticatedUser | undefined = c.get('user');
    if (!orgId || !user) return fail(c, 401, 'UNAUTHORIZED', 'Organization context required.');

    const site = await TenantSitesStore.findByOrg(orgId);
    if (!site) return fail(c, 404, 'SITE_NOT_FOUND', 'No site exists for this organization yet.');

    const entitlement = await TenantSitesStore.entitlementForOrg(orgId);
    const gate = evaluatePublishGate({
      status: site.status,
      isVerified: site.is_verified,
      entitlement,
    });

    if (!gate.allowed) {
      const status = gate.code === 'SUBSCRIPTION_REQUIRED' || gate.code === 'UPGRADE_REQUIRED' ? 403 : 409;
      return fail(c, status as 403 | 409, gate.code || 'PUBLISH_BLOCKED', gate.message || 'Publish blocked.');
    }

    if (site.status === 'PENDING_REVIEW') {
      return fail(c, 409, 'ALREADY_QUEUED', 'This site is already waiting for review.');
    }

    const queueId = await TenantSitesStore.enqueue(site.id, user.userId);
    await TenantSitesStore.setStatus(site.id, 'PENDING_REVIEW');

    return c.json({ success: true, data: { queueId, status: 'PENDING_REVIEW' } }, 202);
  }

  static async listQueue(c: Context) {
    const state = (c.req.query('state') || 'QUEUED').toUpperCase();
    if (!['QUEUED', 'APPROVED', 'REJECTED'].includes(state)) {
      return fail(c, 400, 'INVALID_STATE', 'state must be QUEUED, APPROVED or REJECTED.');
    }
    const rows = await TenantSitesStore.listQueue(state);
    return c.json({ success: true, data: rows });
  }

  static async decideQueueItem(c: Context) {
    const user: AuthenticatedUser | undefined = c.get('user');
    if (!user) return fail(c, 401, 'UNAUTHORIZED', 'Authentication required.');

    const id = c.req.param('id') || '';
    if (!id) return fail(c, 400, 'INVALID_ID', 'A review item id is required.');
    const body = (await c.req.json().catch(() => null)) as
      | { decision?: 'APPROVE' | 'REJECT'; notes?: string }
      | null;
    if (!body || (body.decision !== 'APPROVE' && body.decision !== 'REJECT')) {
      return fail(c, 400, 'INVALID_DECISION', 'decision must be APPROVE or REJECT.');
    }

    const item = await TenantSitesStore.findQueueItem(id);
    if (!item) return fail(c, 404, 'QUEUE_ITEM_NOT_FOUND', 'No such review item.');
    if (item.state !== 'QUEUED') return fail(c, 409, 'ALREADY_REVIEWED', 'This item was already reviewed.');

    if (body.decision === 'APPROVE') {
      await TenantSitesStore.closeQueueItem(id, 'APPROVED', user.userId, body.notes ?? null);
      await TenantSitesStore.setStatus(item.site_id, 'PUBLISHED');
      return c.json({ success: true, data: { queueId: id, state: 'APPROVED', siteStatus: 'PUBLISHED' } });
    }

    await TenantSitesStore.closeQueueItem(id, 'REJECTED', user.userId, body.notes ?? null);
    await TenantSitesStore.setStatus(item.site_id, 'DRAFT');
    return c.json({ success: true, data: { queueId: id, state: 'REJECTED', siteStatus: 'DRAFT' } });
  }
}
