/**
 * NASVEN VartaLekh admin controller — every route here sits behind
 * authMiddleware + the module superadmin guard (routes.ts): token
 * isSuperAdmin claim AND users.is_superadmin === true in DB.
 */

import { Context } from 'hono';
import { fail } from './http-helpers';
import { VartalekhAdminService } from './admin.service';
import { VartalekhArtistService } from './artist.service';
import { VartalekhProfileService } from './profile.service';
import { VartalekhSiteService } from './site.service';
import {
  clampPagination,
  isBasicEmail,
  isValidPostStatus,
  isValidProfileRole,
  normalizeUsername,
  toPublicSettings,
  validateUsername,
} from './utils';
import { broadcastVartalekhRealtime } from './realtime';
import { isSafePublicUrl } from './validation';
import type { SettingsInput } from './types';

export class VartalekhAdminController {
  static async getStats(c: Context) {
    return c.json(await VartalekhAdminService.getStats());
  }

  static async listUsers(c: Context) {
    const { limit, offset: pageOffset } = clampPagination(c.req.query('page'), c.req.query('limit'));
    // Back-compat (P0-8): older clients sent ?offset= directly.
    const offsetRaw = Number.parseInt(String(c.req.query('offset') ?? ''), 10);
    const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? offsetRaw : pageOffset;
    return c.json(await VartalekhAdminService.listUsers(limit, offset));
  }

  /** PUT /dashboard/users/:id/role — profile.role is record-only (see profile.service). */
  static async updateUserRole(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const role = body?.role;
    if (!isValidProfileRole(role)) {
      return fail(c, 400, 'Unsupported role. Supported roles are: Admin, Editor, Author, Artist, Subscriber');
    }
    const result = await VartalekhProfileService.setProfileRole(c.req.param('id') ?? '', role);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update role');
    return c.json({ message: 'Role updated', role: result.data.role });
  }

  /** PATCH /dashboard/users/:id — {name?, email?, username?} on central users + profile. */
  static async updateUser(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const hasName = body.name !== undefined;
    const hasEmail = body.email !== undefined;
    const hasUsername = body.username !== undefined;
    if (!hasName && !hasEmail && !hasUsername) {
      return fail(c, 400, 'At least one of name, email or username is required');
    }
    const input: { name?: string; email?: string; username?: string } = {};
    if (hasName) {
      const name = body.name === null ? '' : String(body.name).trim();
      if (!name) return fail(c, 400, 'Name must not be empty');
      input.name = name;
    }
    if (hasEmail) {
      const email = body.email === null ? '' : String(body.email).trim().toLowerCase();
      if (!isBasicEmail(email)) return fail(c, 400, 'Invalid email address');
      input.email = email;
    }
    if (hasUsername) {
      const username = body.username === null ? '' : normalizeUsername(String(body.username));
      const problem = validateUsername(username);
      if (problem) return fail(c, 400, problem);
      input.username = username;
    }
    const result = await VartalekhProfileService.updateDashboardUser(c.req.param('id') ?? '', input);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update user');
    return c.json({ message: 'User updated', user: result.data });
  }

  /** POST /posts/:id/ai-fix-slug — deterministic slug repair (no AI call; legacy button label). */
  static async fixPostSlug(c: Context) {
    const result = await VartalekhAdminService.fixPostSlug(c.req.param('id') ?? '');
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not fix slug');
    return c.json({ message: 'Slug fixed', newSlug: result.data.newSlug });
  }

  static async listLogs(c: Context) {
    return c.json(await VartalekhAdminService.listLogs(100));
  }

  static async createCategory(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const result = await VartalekhAdminService.createCategory({
      name: body.name,
      slug: body.slug,
      description: body.description ?? null,
    });
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not create category');
    return c.json({ message: 'Category created successfully', category: result.data }, 201);
  }

  static async updateCategory(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const result = await VartalekhAdminService.updateCategory(c.req.param('id') ?? '', {
      name: body.name,
      slug: body.slug,
      description: body.description,
    });
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update category');
    return c.json({ message: 'Category updated successfully', category: result.data });
  }

  static async deleteCategory(c: Context) {
    const result = await VartalekhAdminService.deleteCategory(c.req.param('id') ?? '');
    if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not delete category');
    return c.json({ message: 'Category deleted successfully' });
  }

  static async updatePostStatus(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const status = body?.status;
    if (!status) return fail(c, 400, 'Status is required');
    if (!isValidPostStatus(status)) return fail(c, 400, 'Invalid status value');
    const result = await VartalekhAdminService.setPostStatus(c.req.param('id') ?? '', status);
    if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not update status');
    broadcastVartalekhRealtime({ type: 'post.updated', postId: c.req.param('id') ?? '', status: String(status) });
    return c.json({ message: `Post status updated to ${status}` });
  }

  /** PUT /dashboard/posts/:id/review — approve/reject a pending author edit. */
  static async reviewPost(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    const decision = body?.decision;
    if (decision !== 'approve' && decision !== 'reject') return fail(c, 400, 'Decision must be approve or reject');
    const result = await VartalekhAdminService.reviewPost(c.req.param('id') ?? '', decision);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not review post');
    return c.json({ message: `Pending review ${result.data.decision}`, id: result.data.id, decision: result.data.decision });
  }

  static async getSettings(c: Context) {
    const row = await VartalekhSiteService.getSettingsRow();
    return c.json(row ?? toPublicSettings(null));
  }

  static async updateSettings(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    // Settings hardening (P0-5): reject malformed contact email / unsafe logo URL.
    if (body.contact_email && !isBasicEmail(String(body.contact_email))) {
      return fail(c, 400, 'Invalid contact email address');
    }
    if (body.site_logo && !isSafePublicUrl(String(body.site_logo))) {
      return fail(c, 400, 'Site logo must be an https URL or root-relative path');
    }
    const input: SettingsInput = {};
    for (const key of ['site_title', 'site_description', 'site_logo', 'contact_email', 'social_links'] as const) {
      if (body[key] !== undefined) (input as Record<string, unknown>)[key] = body[key];
    }
    const row = await VartalekhSiteService.upsertSettings(input);
    return c.json({ message: 'Settings updated successfully', settings: row });
  }

  /** POST /navigation — bulk {items:[...]} replace (source backend) or single item (source dashboard). */
  static async createNavigation(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    if (Array.isArray(body.items)) {
      const result = await VartalekhAdminService.replaceNavigation(body.items);
      if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not update navigation');
      return c.json({ message: 'Navigation updated successfully' });
    }
    const result = await VartalekhAdminService.createNavigation(body);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not create navigation item');
    return c.json({ message: 'Navigation item created successfully', item: result.data }, 201);
  }

  static async updateNavigation(c: Context) {
    const body = await c.req.json<Record<string, any>>().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const result = await VartalekhAdminService.updateNavigation(c.req.param('id') ?? '', body);
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not update navigation item');
    return c.json({ message: 'Navigation item updated successfully', item: result.data });
  }

  static async deleteNavigation(c: Context) {
    const result = await VartalekhAdminService.deleteNavigation(c.req.param('id') ?? '');
    if (!result.ok) return fail(c, result.status ?? 400, result.message || 'Could not delete navigation item');
    return c.json({ message: 'Navigation item deleted successfully' });
  }

  static async listArtistApplications(c: Context) {
    return c.json(await VartalekhArtistService.listArtistApplications());
  }

  /** POST /dashboard/artist-applications/:id/approve|reject (source frontend verb). */
  static async decideArtistApplication(c: Context) {
    const action = c.req.param('action');
    if (action !== 'approve' && action !== 'reject') return fail(c, 400, 'Invalid action');
    const body = await c.req.json<Record<string, any>>().catch(() => ({} as Record<string, any>));
    const result = await VartalekhArtistService.decideArtistApplication(
      c.req.param('id') ?? '',
      action,
      String(c.get('user').userId),
      typeof body?.reason === 'string' ? body.reason : undefined
    );
    if (!result.ok || !result.data) return fail(c, result.status ?? 400, result.message || 'Could not process application');
    broadcastVartalekhRealtime({ type: 'artist.decided' });
    return c.json(result.data);
  }
}
