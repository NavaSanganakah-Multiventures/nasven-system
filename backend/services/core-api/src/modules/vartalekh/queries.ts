/** Shared post SELECT fragments for the vartalekh module (Rule 12 split). */

export const POST_JOIN = `p.*, COALESCE(c.slug, 'uncategorized') AS category_slug,
  COALESCE(c.name, 'Uncategorized') AS category_name,
  COALESCE(u.full_name, 'Unknown Author') AS author_name,
  pr.username AS author_handle
  FROM vartalekh_posts p
  LEFT JOIN vartalekh_categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id`;

/**
 * List-facing SELECT (Phase 1 perf): the public list endpoints only need
 * card fields, so p.content, meta_data/faqs (editor-only blobs) and the
 * internal author_id stay in the DB (the detail endpoint already returns
 * the full row). Cards get a server-derived plain-text excerpt instead of
 * shipping full HTML to the browser and stripping it there.
 */
export const POST_LIST_SELECT = `p.id, p.category_id, p.title, p.slug,
  COALESCE(NULLIF(p.excerpt, ''), left(regexp_replace(p.content, '<[^>]*>', '', 'g'), 200)) AS excerpt,
  p.cover_image_url, p.status, p.visibility, p.published_at, p.updated_at, p.seo_score,
  COALESCE(c.slug, 'uncategorized') AS category_slug,
  COALESCE(c.name, 'Uncategorized') AS category_name,
  COALESCE(u.full_name, 'Unknown Author') AS author_name,
  pr.username AS author_handle
  FROM vartalekh_posts p
  LEFT JOIN vartalekh_categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id`;
