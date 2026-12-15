/**
 * NASVEN VartaLekh admin category writes (Rule 12 split from admin.service.ts).
 * Delegated to by VartalekhAdminService so existing callers are unchanged.
 */

import { db } from '../../core/db/pool';
import type { PostInput, VartalekhCategoryRow } from './types';
import { VartalekhService, type ServiceResult } from './service';
import { isUuidLike, slugify, toCount } from './utils';
import { CATEGORY_SLUG_MAX, validateCategoryName } from './validation';

export class VartalekhCategoriesAdminService {
  static async createCategory(input: {
    name?: string;
    slug?: string;
    description?: string | null;
  }): Promise<ServiceResult<VartalekhCategoryRow>> {
    const name = validateCategoryName(input.name);
    if (!name) return { ok: false, status: 400, message: 'Name is required (max 160 characters)' };
    const slug = slugify(input.slug || name);
    if (slug.length > CATEGORY_SLUG_MAX) return { ok: false, status: 400, message: 'Slug is too long (max 120 characters)' };
    const clash = await db.query('SELECT id FROM vartalekh_categories WHERE slug = $1', [slug]);
    if (clash.rows.length) return { ok: false, status: 409, message: 'Category or Slug already exists' };
    try {
      const res = await db.query(
        'INSERT INTO vartalekh_categories (name, slug, description) VALUES ($1, $2, $3) RETURNING *',
        [name, slug, input.description ?? null]
      );
      await VartalekhService.logSystem('info', 'vartalekh.categories', `category.created:${slug}`);
      return { ok: true, data: res.rows[0] as VartalekhCategoryRow };
    } catch (err) {
      if ((err as { code?: string })?.code === '23505') return { ok: false, status: 409, message: 'Category or Slug already exists' };
      throw err;
    }
  }

  static async updateCategory(
    id: string,
    input: { name?: string; slug?: string; description?: string | null }
  ): Promise<ServiceResult<VartalekhCategoryRow>> {
    const cur = await db.query('SELECT * FROM vartalekh_categories WHERE id = $1', [id]);
    if (!cur.rows.length) return { ok: false, status: 404, message: 'Category not found' };
    const slug = input.slug !== undefined ? slugify(input.slug) : undefined;
    if (slug !== undefined && slug.length > CATEGORY_SLUG_MAX) return { ok: false, status: 400, message: 'Slug is too long (max 120 characters)' };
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
    if (input.name !== undefined) {
      const validName = validateCategoryName(input.name);
      if (!validName) return { ok: false, status: 400, message: 'Name must be non-empty (max 160 characters)' };
      push('name', validName);
    }
    if (slug !== undefined) push('slug', slug);
    if (input.description !== undefined) push('description', input.description);
    if (!sets.length) return { ok: true, data: cur.rows[0] as VartalekhCategoryRow };
    sets.push('updated_at = CURRENT_TIMESTAMP');
    params.push(id);
    try {
      const res = await db.query(
        `UPDATE vartalekh_categories SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      await VartalekhService.logSystem('info', 'vartalekh.categories', `category.updated:${id}`);
      return { ok: true, data: res.rows[0] as VartalekhCategoryRow };
    } catch (err) {
      if ((err as { code?: string })?.code === '23505') return { ok: false, status: 409, message: 'Category or Slug already exists' };
      throw err;
    }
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
}

export async function resolveCategoryId(
    input: Pick<PostInput, 'category_id' | 'category_slug'>
  ): Promise<{ categoryId: string | null } | { error: string }> {
    if (input.category_id) {
      if (!isUuidLike(input.category_id)) return { error: 'Invalid category_id' };
      const res = await db.query('SELECT id FROM vartalekh_categories WHERE id = $1', [input.category_id]);
      if (!res.rows.length) return { error: 'Category not found' };
      return { categoryId: input.category_id };
    }
    if (input.category_slug) {
      const res = await db.query('SELECT id FROM vartalekh_categories WHERE slug = $1', [slugify(input.category_slug)]);
      return { categoryId: res.rows.length ? String(res.rows[0].id) : null };
    }
    return { categoryId: null };
  }
