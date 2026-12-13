/**
 * NASVEN VartaLekh post tags — slug-unique tag rows + post join sync.
 * Sync replaces a post's tag set wholesale (create/update send the full
 * desired set; absent `tags` in an update leaves the set untouched).
 */

import { db } from '../../core/db/pool';
import { slugify } from './utils';

export interface TagRef {
  slug: string;
  name: string;
}

/** Replace a post's tags with the normalized names; returns the live set. */
export async function syncPostTags(postId: string, names: string[]): Promise<TagRef[]> {
  const resolved: Array<TagRef & { id: string }> = [];
  for (const name of names) {
    const slug = slugify(name);
    let existing = await db.query('SELECT id, slug, name FROM vartalekh_tags WHERE slug = $1', [slug]);
    if (!existing.rows.length) {
      try {
        existing = await db.query(
          'INSERT INTO vartalekh_tags (name, slug) VALUES ($1, $2) RETURNING id, slug, name',
          [name, slug]
        );
      } catch (err) {
        // Concurrent create won the slug race: re-read the winner's row.
        if ((err as { code?: string })?.code !== '23505') throw err;
        existing = await db.query('SELECT id, slug, name FROM vartalekh_tags WHERE slug = $1', [slug]);
      }
    }
    const row = (existing.rows[0] ?? {}) as Record<string, unknown>;
    resolved.push({
      id: row.id ? String(row.id) : slug,
      slug: typeof row.slug === 'string' && row.slug ? row.slug : slug,
      name: typeof row.name === 'string' && row.name ? row.name : name,
    });
  }
  const ids = resolved.map((t) => t.id);
  if (ids.length) {
    await db.query('DELETE FROM vartalekh_post_tags WHERE post_id = $1 AND tag_id <> ALL($2::uuid[])', [
      postId,
      ids,
    ]);
    for (const tagId of ids) {
      await db.query('INSERT INTO vartalekh_post_tags (post_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
        postId,
        tagId,
      ]);
    }
  } else {
    await db.query('DELETE FROM vartalekh_post_tags WHERE post_id = $1', [postId]);
  }
  return resolved.map(({ slug, name }) => ({ slug, name }));
}

/** post_id -> tags for a page of posts (single joined query). */
export async function tagsForPosts(postIds: string[]): Promise<Map<string, TagRef[]>> {
  const out = new Map<string, TagRef[]>();
  if (!postIds.length) return out;
  const res = await db.query(
    `SELECT pt.post_id, t.slug, t.name FROM vartalekh_post_tags pt
     JOIN vartalekh_tags t ON t.id = pt.tag_id
     WHERE pt.post_id = ANY($1) ORDER BY t.name ASC`,
    [postIds]
  );
  for (const r of res.rows as Array<Record<string, unknown>>) {
    const postId = String(r.post_id);
    const list = out.get(postId) ?? [];
    list.push({ slug: String(r.slug), name: String(r.name) });
    out.set(postId, list);
  }
  return out;
}

/** Attach `tags` arrays to post rows (detail/list/dashboard/profile). */
export async function withTags<T extends { id: string }>(rows: T[]): Promise<Array<T & { tags: TagRef[] }>> {
  const tagMap = await tagsForPosts(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, tags: tagMap.get(r.id) ?? [] }));
}

/** Public tag index with published+public post counts. */
export async function listTags(): Promise<Array<TagRef & { post_count: number }>> {
  const res = await db.query(
    `SELECT t.slug, t.name, COUNT(p.id)::int AS post_count
     FROM vartalekh_tags t
     LEFT JOIN vartalekh_post_tags pt ON pt.tag_id = t.id
     LEFT JOIN vartalekh_posts p ON p.id = pt.post_id AND p.status = 'Published' AND p.visibility = 'public'
     GROUP BY t.id, t.slug, t.name
     ORDER BY post_count DESC, t.name ASC`
  );
  return (res.rows as Array<Record<string, unknown>>).map((r) => ({
    slug: String(r.slug),
    name: String(r.name),
    post_count: Number((r.post_count as number) ?? 0),
  }));
}
