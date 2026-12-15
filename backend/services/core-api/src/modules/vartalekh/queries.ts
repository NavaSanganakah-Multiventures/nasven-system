/** Shared post SELECT fragments for the vartalekh module (Rule 12 split). */

export const POST_JOIN = `p.*, COALESCE(c.slug, 'uncategorized') AS category_slug,
  COALESCE(c.name, 'Uncategorized') AS category_name,
  COALESCE(u.full_name, 'Unknown Author') AS author_name,
  pr.username AS author_handle,
  pv.post_id IS NOT NULL AS needs_review, pv.updated_at AS pending_updated_at,
  pv.ai_review_verdict AS pending_ai_verdict, pv.ai_review_reason AS pending_ai_reason
  FROM vartalekh_posts p
  LEFT JOIN vartalekh_categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id
  LEFT JOIN vartalekh_post_pending_versions pv ON pv.post_id = p.id`;

/**
 * List-facing SELECT (Phase 1 perf): the public list endpoints only need
 * card fields, so p.content and meta_data/faqs (editor-only blobs) stay in
 * the DB. author_id IS included (dashboard "My Posts" filtering needs it;
 * the detail endpoint already exposes the full row). Cards get a
 * server-derived plain-text excerpt instead of shipping full HTML.
 */
export const POST_LIST_SELECT = `p.id, p.author_id, p.category_id, p.title, p.slug,
  COALESCE(NULLIF(p.excerpt, ''), left(regexp_replace(p.content, '<[^>]*>', '', 'g'), 200)) AS excerpt,
  p.cover_image_url, p.status, p.visibility, p.published_at, p.updated_at, p.seo_score,
  p.scheduled_at, p.view_count,
  pv.post_id IS NOT NULL AS needs_review, pv.updated_at AS pending_updated_at,
  pv.ai_review_verdict AS pending_ai_verdict, pv.ai_review_reason AS pending_ai_reason,
  p.ai_review_verdict, p.ai_review_reason, p.ai_reviewed_at,
  COALESCE(c.slug, 'uncategorized') AS category_slug,
  COALESCE(c.name, 'Uncategorized') AS category_name,
  COALESCE(u.full_name, 'Unknown Author') AS author_name,
  pr.username AS author_handle
  FROM vartalekh_posts p
  LEFT JOIN vartalekh_categories c ON c.id = p.category_id
  LEFT JOIN users u ON u.id = p.author_id
  LEFT JOIN vartalekh_author_profiles pr ON pr.user_id = p.author_id
  LEFT JOIN vartalekh_post_pending_versions pv ON pv.post_id = p.id`;
