/**
 * NASVEN VartaLekh site service — single-row settings (public view is
 * whitelisted in utils.toPublicSettings) and navigation items.
 * Navigation rows expose both `url`/`href` and `priority`/`position`:
 * the source backend used url/priority, its dashboard frontend href/position.
 */

import { db } from '../../core/db/pool';
import type {
  NavigationInput,
  SettingsInput,
  VartalekhNavigationRow,
  VartalekhSettingsRow,
} from './types';
import { buildSettingsPatch } from './access';
import { deriveAuthorHandle, toPublicSettings } from './utils';
import { isSafePublicUrl } from './validation';
import { promoteDueScheduledPosts } from './scheduled';

/** Drop private rows (JS guard behind the SQL filter) + derive author_handle. */
function withDerivedAuthorHandle(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  return rows
    .filter((r) => r.visibility !== 'private')
    .map((r) => ({
      ...r,
      author_handle:
        ((r.author_handle as string | null) || '').trim() || deriveAuthorHandle(r.author_name),
    }));
}

export class VartalekhSiteService {
  static async getSettingsRow(): Promise<VartalekhSettingsRow | null> {
    const res = await db.query('SELECT * FROM vartalekh_settings LIMIT 1');
    return res.rows.length ? (res.rows[0] as VartalekhSettingsRow) : null;
  }

  static async getPublicSettings(): Promise<Record<string, string | null>> {
    return toPublicSettings(await VartalekhSiteService.getSettingsRow());
  }

  static async upsertSettings(input: SettingsInput): Promise<VartalekhSettingsRow | null> {
    // M2 blank-overwrite guard lives in buildSettingsPatch (access.ts): empty
    // site_title/site_description/contact_email never reach the write set,
    // so a blank form field keeps the stored value. Logo/social may clear.
    const patch = buildSettingsPatch(input);
    const columns = ['site_title', 'site_description', 'site_logo', 'contact_email', 'social_links'] as const;
    const existing = await VartalekhSiteService.getSettingsRow();
    if (existing?.id) {
      const sets: string[] = [];
      const params: unknown[] = [];
      for (const col of columns) {
        if (patch[col] !== undefined) {
          params.push(patch[col]);
          sets.push(`${col} = $${params.length}`);
        }
      }
      if (!sets.length) return existing;
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(existing.id);
      const res = await db.query(
        `UPDATE vartalekh_settings SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      return res.rows.length ? (res.rows[0] as VartalekhSettingsRow) : existing;
    }
    const res = await db.query(
      `INSERT INTO vartalekh_settings (site_title, site_description, site_logo, contact_email, social_links)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        patch.site_title ?? null, patch.site_description ?? null, patch.site_logo ?? null,
        patch.contact_email ?? null, patch.social_links ?? null,
      ]
    );
    return res.rows.length ? (res.rows[0] as VartalekhSettingsRow) : null;
  }

  /** Everything buildSitemapXml needs (published posts + cats + authors). */
  static async getSitemapData(): Promise<{
    posts: Array<Record<string, unknown>>;
    categories: Array<{ slug: string }>;
    authors: Array<{ user_id: string; username: string | null; updated_at?: string | null }>;
  }> {
    await promoteDueScheduledPosts();
    const [postsRes, catsRes, authorsRes] = await Promise.all([
      db.query(
        `SELECT p.slug, p.visibility, p.updated_at, p.published_at,
                pr.username AS author_handle,
                u.full_name AS author_name,
                COALESCE(c.slug, 'uncategorized') AS category_slug
         FROM vartalekh_posts p
         LEFT JOIN vartalekh_categories c ON c.id = p.category_id
         LEFT JOIN users u ON u.id = p.author_id
         LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id
         WHERE p.status = 'Published' AND p.visibility = 'public'`
      ),
      db.query('SELECT slug FROM vartalekh_categories'),
      db.query('SELECT user_id, username, updated_at FROM vartalekh_author_profiles'),
    ]);
    return {
      // JS guard mirrors the SQL visibility filter (defense in depth);
      // author_handle derives from the central name when no username set.
      posts: withDerivedAuthorHandle(postsRes.rows as Array<Record<string, unknown>>),
      categories: catsRes.rows as Array<{ slug: string }>,
      authors: authorsRes.rows as Array<{ user_id: string; username: string | null; updated_at?: string | null }>,
    };
  }

  /** Latest published+public posts for the RSS feed (optionally by category slug). */
  static async getFeedPosts(categorySlug?: string | null): Promise<Array<Record<string, unknown>>> {
    await promoteDueScheduledPosts();
    const params: unknown[] = [];
    let where = "p.status = 'Published' AND p.visibility = 'public'";
    if (categorySlug) {
      params.push(categorySlug.trim().toLowerCase());
      where += ` AND c.slug = $${params.length}`;
    }
    const res = await db.query(
      `SELECT p.title, p.slug, p.visibility, p.published_at, p.updated_at,
              COALESCE(NULLIF(p.excerpt, ''), left(regexp_replace(p.content, '<[^>]*>', '', 'g'), 300)) AS excerpt,
              pr.username AS author_handle, u.full_name AS author_name,
              COALESCE(c.slug, 'uncategorized') AS category_slug
       FROM vartalekh_posts p
       LEFT JOIN vartalekh_categories c ON c.id = p.category_id
       LEFT JOIN users u ON u.id = p.author_id
       LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id
       WHERE ${where}
       ORDER BY p.published_at DESC NULLS LAST, p.updated_at DESC LIMIT 20`,
      params
    );
    return withDerivedAuthorHandle(res.rows as Array<Record<string, unknown>>);
  }

  static mapNavigation(row: Record<string, unknown>): VartalekhNavigationRow {
    return {
      ...(row as VartalekhNavigationRow),
      url: String(row.url ?? ''),
      href: String(row.url ?? ''),
      position: Number(row.priority ?? 0),
    };
  }

  static async listNavigation(): Promise<VartalekhNavigationRow[]> {
    const res = await db.query(
      'SELECT * FROM vartalekh_navigation ORDER BY priority ASC, created_at ASC'
    );
    return res.rows.map((r) => VartalekhSiteService.mapNavigation(r as Record<string, unknown>));
  }

  /** Accepts source-backend (url/priority) and source-frontend (href/position) keys. */
  static navigationValues(
    input: NavigationInput
  ): { label: string; url: string; priority: number; location: string } | null {
    const label = (input.label ?? '').toString().trim();
    const url = (input.url ?? input.href ?? '').toString().trim();
    // URL allowlist (P0-2 part): http(s) or root-relative only — no
    // javascript:/data:/protocol-relative links ever reach the navbar.
    if (!label || !url || !isSafePublicUrl(url)) return null;
    const prioRaw = input.priority ?? input.position;
    const priority =
      prioRaw !== undefined && prioRaw !== null && String(prioRaw).trim() !== ''
        ? Number(prioRaw)
        : 0;
    return {
      label,
      url,
      priority: Number.isFinite(priority) ? Math.trunc(priority) : 0,
      location: (input.location ?? 'header').toString().trim() || 'header',
    };
  }
}
