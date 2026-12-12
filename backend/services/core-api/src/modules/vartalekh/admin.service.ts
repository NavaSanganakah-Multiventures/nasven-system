/**
 * NASVEN VartaLekh admin/dashboard service — stats, central users list
 * (minimal fields only), logs, category & navigation writes. Every
 * caller sits behind the module superadmin guard (routes.ts); artist
 * application decisions live in artist.service.ts.
 */

import { db } from '../../core/db/pool';
import type { NavigationInput, VartalekhCategoryRow, VartalekhNavigationRow } from './types';
import { VartalekhService, type ServiceResult } from './service';
import { VartalekhSiteService } from './site.service';
import { slugify, toCount } from './utils';

export class VartalekhAdminService {
  static async getStats(): Promise<Record<string, unknown>> {
    const [postStats, roleStats, catRes, userRes, pendingReviews, pendingApps] = await Promise.all([
      db.query("SELECT status, COUNT(*)::int AS count FROM vartalekh_posts GROUP BY status"),
      db.query('SELECT role, COUNT(*)::int AS count FROM vartalekh_author_profiles GROUP BY role'),
      db.query('SELECT COUNT(*)::int AS count FROM vartalekh_categories'),
      db.query('SELECT COUNT(*)::int AS count FROM users'),
      db.query("SELECT COUNT(*)::int AS count FROM vartalekh_posts WHERE status = 'Pending Review'"),
      db.query("SELECT COUNT(*)::int AS count FROM vartalekh_artist_applications WHERE status = 'pending'"),
    ]);
    const posts = postStats.rows.map((r: Record<string, unknown>) => ({
      status: String(r.status ?? 'Unknown'),
      count: toCount(r.count),
    }));
    const users = roleStats.rows.map((r: Record<string, unknown>) => ({
      role: String(r.role ?? 'Author'),
      count: toCount(r.count),
    }));
    return {
      posts,
      users,
      categories: toCount(catRes.rows[0]?.count),
      totalPosts: posts.reduce((sum, p) => sum + p.count, 0),
      totalUsers: toCount(userRes.rows[0]?.count),
      totalCategories: toCount(catRes.rows[0]?.count),
      pendingReviews: toCount(pendingReviews.rows[0]?.count),
      pendingArtistApplications: toCount(pendingApps.rows[0]?.count),
    };
  }

  /** Central users, minimal fields only — never password/token columns. */
  static async listUsers(limit: number, offset: number): Promise<Array<Record<string, unknown>>> {
    const res = await db.query(
      `SELECT u.id, u.full_name AS name, u.email, u.is_superadmin, u.is_verified,
         u.created_at, p.username, p.role
       FROM users u
       LEFT JOIN vartalekh_author_profiles p ON p.user_id = u.id
       ORDER BY u.created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return res.rows.map((r: Record<string, unknown>) => ({
      id: r.id,
      name: r.name ?? r.full_name ?? null,
      email: r.email,
      username: r.username ?? null,
      role: r.role ?? 'Author',
      is_superadmin: r.is_superadmin === true,
      is_verified: r.is_verified === true,
      created_at: r.created_at,
    }));
  }

  static async listLogs(limit = 100): Promise<Array<Record<string, unknown>>> {
    const res = await db.query(
      `SELECT id, level, context, message, created_at, created_at AS timestamp
       FROM vartalekh_system_logs ORDER BY created_at DESC LIMIT $1`,
      [limit]
    );
    return res.rows as Array<Record<string, unknown>>;
  }

  static async createCategory(input: {
    name?: string;
    slug?: string;
    description?: string | null;
  }): Promise<ServiceResult<VartalekhCategoryRow>> {
    const name = (input.name ?? '').toString().trim();
    if (!name) return { ok: false, status: 400, message: 'Name and Slug are required' };
    const slug = slugify(input.slug || name);
    const clash = await db.query('SELECT id FROM vartalekh_categories WHERE slug = $1', [slug]);
    if (clash.rows.length) return { ok: false, status: 409, message: 'Category or Slug already exists' };
    const res = await db.query(
      'INSERT INTO vartalekh_categories (name, slug, description) VALUES ($1, $2, $3) RETURNING *',
      [name, slug, input.description ?? null]
    );
    await VartalekhService.logSystem('info', 'vartalekh.categories', `category.created:${slug}`);
    return { ok: true, data: res.rows[0] as VartalekhCategoryRow };
  }

  static async updateCategory(
    id: string,
    input: { name?: string; slug?: string; description?: string | null }
  ): Promise<ServiceResult<VartalekhCategoryRow>> {
    const cur = await db.query('SELECT * FROM vartalekh_categories WHERE id = $1', [id]);
    if (!cur.rows.length) return { ok: false, status: 404, message: 'Category not found' };
    const slug = input.slug !== undefined ? slugify(input.slug) : undefined;
    if (slug !== undefined) {
      const clash = await db.query(
        'SELECT id FROM vartalekh_categories WHERE slug = $1 AND id <> $2',
        [slug, id]
      );
      if (clash.rows.length) return { ok: false, status: 409, message: 'Category or Slug already exists' };
    }
    const sets: string[] = [];
    const params: unknown[] = [];
    const push = (col: string, val: unknown) => {
      params.push(val);
      sets.push(`${col} = $${params.length}`);
    };
    if (input.name !== undefined) push('name', input.name);
    if (slug !== undefined) push('slug', slug);
    if (input.description !== undefined) push('description', input.description);
    if (!sets.length) return { ok: true, data: cur.rows[0] as VartalekhCategoryRow };
    sets.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    const res = await db.query(
      `UPDATE vartalekh_categories SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );
    await VartalekhService.logSystem('info', 'vartalekh.categories', `category.updated:${id}`);
    return { ok: true, data: res.rows[0] as VartalekhCategoryRow };
  }

  /** Admin status transition; stamps published_at only when going Published. */
  static async setPostStatus(id: string, status: string): Promise<ServiceResult<{ id: string; status: string }>> {
    const res = await db.query(
      `UPDATE vartalekh_posts
       SET status = $1,
           published_at = CASE WHEN $1 = 'Published' THEN CURRENT_TIMESTAMP ELSE published_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 RETURNING id, status`,
      [status, id]
    );
    if (!res.rows.length) return { ok: false, status: 404, message: 'Post not found' };
    await VartalekhService.logSystem('info', 'vartalekh.posts', `post.status:${status}:${id}`);
    return { ok: true, data: res.rows[0] as { id: string; status: string } };
  }

  static async deleteCategory(id: string): Promise<ServiceResult<{ id: string }>> {
    const cur = await db.query('SELECT id FROM vartalekh_categories WHERE id = $1', [id]);
    if (!cur.rows.length) return { ok: false, status: 404, message: 'Category not found' };
    const used = await db.query(
      'SELECT COUNT(*)::int AS count FROM vartalekh_posts WHERE category_id = $1',
      [id]
    );
    if (toCount(used.rows[0]?.count) > 0) {
      return { ok: false, status: 400, message: 'Category is in use by existing posts and cannot be deleted' };
    }
    await db.query('DELETE FROM vartalekh_categories WHERE id = $1', [id]);
    await VartalekhService.logSystem('info', 'vartalekh.categories', `category.deleted:${id}`);
    return { ok: true, data: { id } };
  }

  static async replaceNavigation(items: NavigationInput[]): Promise<ServiceResult<null>> {
    const values = items.map((i) => VartalekhSiteService.navigationValues(i));
    if (values.some((v) => v === null)) {
      return { ok: false, status: 400, message: 'Each navigation item requires label and url' };
    }
    await db.query('DELETE FROM vartalekh_navigation');
    for (const v of values as Array<NonNullable<ReturnType<typeof VartalekhSiteService.navigationValues>>>) {
      await db.query(
        'INSERT INTO vartalekh_navigation (label, url, priority, location) VALUES ($1, $2, $3, $4)',
        [v.label, v.url, v.priority, v.location]
      );
    }
    await VartalekhService.logSystem('info', 'vartalekh.navigation', 'navigation.replaced');
    return { ok: true, data: null };
  }

  static async createNavigation(input: NavigationInput): Promise<ServiceResult<VartalekhNavigationRow>> {
    const v = VartalekhSiteService.navigationValues(input);
    if (!v) return { ok: false, status: 400, message: 'Label and url are required' };
    const res = await db.query(
      'INSERT INTO vartalekh_navigation (label, url, priority, location) VALUES ($1, $2, $3, $4) RETURNING *',
      [v.label, v.url, v.priority, v.location]
    );
    await VartalekhService.logSystem('info', 'vartalekh.navigation', 'navigation.created');
    return { ok: true, data: VartalekhSiteService.mapNavigation(res.rows[0] as Record<string, unknown>) };
  }

  static async updateNavigation(
    id: string,
    input: NavigationInput
  ): Promise<ServiceResult<VartalekhNavigationRow>> {
    const cur = await db.query('SELECT * FROM vartalekh_navigation WHERE id = $1', [id]);
    if (!cur.rows.length) return { ok: false, status: 404, message: 'Navigation item not found' };
    const current = cur.rows[0] as Record<string, unknown>;
    const merged = VartalekhSiteService.navigationValues({
      label: input.label ?? String(current.label ?? ''),
      url: input.url ?? input.href ?? String(current.url ?? ''),
      priority: input.priority ?? input.position ?? Number(current.priority ?? 0),
      location: input.location ?? String(current.location ?? 'header'),
    });
    if (!merged) return { ok: false, status: 400, message: 'Label and url are required' };
    const res = await db.query(
      `UPDATE vartalekh_navigation
       SET label = $1, url = $2, priority = $3, location = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 RETURNING *`,
      [merged.label, merged.url, merged.priority, merged.location, id]
    );
    const row = res.rows[0] as Record<string, unknown>;
    // Overlay the written values onto the RETURNING row: identical on
    // PostgreSQL, and keeps the response correct even if a driver/mock
    // returns the pre-update row.
    return {
      ok: true,
      data: VartalekhSiteService.mapNavigation({
        ...row,
        label: merged.label,
        url: merged.url,
        priority: merged.priority,
        location: merged.location,
      }),
    };
  }

  static async deleteNavigation(id: string): Promise<ServiceResult<{ id: string }>> {
    const res = await db.query('DELETE FROM vartalekh_navigation WHERE id = $1 RETURNING id', [id]);
    if (!res.rows.length) return { ok: false, status: 404, message: 'Navigation item not found' };
    await VartalekhService.logSystem('info', 'vartalekh.navigation', `navigation.deleted:${id}`);
    return { ok: true, data: { id } };
  }

  /**
   * Deterministic slug repair (the frontend button is legacy-labelled
   * "AI Fix" — no AI provider is called here, and no AI claim is made).
   * Regenerates the slug from the title via the shared slugify +
   * uniqueness logic; unchanged when the title already matches.
   */
  static async fixPostSlug(id: string): Promise<ServiceResult<{ newSlug: string }>> {
    const res = await db.query('SELECT id, title, slug FROM vartalekh_posts WHERE id = $1', [id]);
    if (!res.rows.length) return { ok: false, status: 404, message: 'Post not found' };
    const row = res.rows[0] as Record<string, unknown>;
    const newSlug = await VartalekhService.uniqueSlug(String(row.title ?? ''), id);
    if (newSlug !== String(row.slug ?? '')) {
      await db.query(
        'UPDATE vartalekh_posts SET slug = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [newSlug, id]
      );
      await VartalekhService.logSystem('info', 'vartalekh.posts', `post.slug_fixed:${id}`);
    }
    return { ok: true, data: { newSlug } };
  }
}
