import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Builds the public article URL for a post. Stored slugs may already be in
 * the legacy /@<author>/<category>/a?a=<part> form; plain slugs are wrapped
 * into it so the [username]/[category]/[slug] route resolves them via the
 * `a` query param regardless of the author/category segments.
 */
export function articleHref(post: any): string {
  const raw = String(post?.slug || '');
  if (!raw) return '/blog';
  // Legacy stored slug (/@user/category/a?a=part) keeps working as-is.
  if (raw.includes('?a=')) return raw.startsWith('/') ? raw : `/${raw}`;
  if (raw.startsWith('/@') && raw.split('/').filter(Boolean).length === 3) return raw;
  const slugPart = raw.replace(/^\/+/, '').split('/').pop() || raw;
  const user = post.author_handle || post.author_username || post.username || 'author';
  const category = post.category_slug || 'general';
  // Canonical form: /@{author_handle}/{category_slug}/{slug}
  return `/@${user}/${category}/${slugPart}`;
}

// Mirrors the backend vartalekh slugify exactly: unicode-aware, combining
// marks (\p{M}) kept so Devanagari stays readable, 180-char cap, never empty.
export function slugify(text: string): string {
  const cleaned = text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  const capped = cleaned.slice(0, 180).replace(/-+$/g, '');
  return capped || 'post';
}
