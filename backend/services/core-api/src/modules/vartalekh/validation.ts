/**
 * NASVEN VartaLekh input validation (audit P0-5/P0-2-url part).
 * Pure helpers shared by post create/update, categories and site settings:
 * type/length guards so bad shapes become honest 400s instead of PG 500s,
 * and http(s)/relative-only URL allowlists for user-supplied links/images
 * (javascript:/data:/protocol-relative never reach stored content).
 * Full HTML sanitization on write stays a tracked decision (render-side
 * DOMPurify remains the current XSS backstop) — see backend/docs/vartalekh.md.
 */

import { slugify, toTextField } from './utils';
import type { PostInput } from './types';

export const POST_TITLE_MAX = 300;
export const POST_CONTENT_MAX = 200_000;
export const POST_EXCERPT_MAX = 1_000;
export const POST_BLOB_MAX = 50_000; // serialized meta_data / faqs ceiling
export const CATEGORY_NAME_MAX = 160; // DB VARCHAR(160)
export const CATEGORY_SLUG_MAX = 120; // DB VARCHAR(120)

/** Accepts absolute http(s) URLs and root-relative paths (never "//host"). */
export function isSafePublicUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v || v.length > 2048 || /[\s\u0000-\u001f\u007f]/.test(v)) return false;
  if (v.startsWith('//')) return false;
  return v.startsWith('https://') || v.startsWith('http://') || v.startsWith('/');
}

/** undefined/null -> null (clear/absent); finite 0..100 -> int; else 'invalid'. */
export function normalizeSeoScore(value: unknown): number | null | 'invalid' {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) return 'invalid';
  return Math.trunc(n);
}

function isBoundedString(value: unknown, max: number, allowEmpty = false): boolean {
  if (typeof value !== 'string') return false;
  const t = value.trim();
  return (allowEmpty || t.length > 0) && t.length <= max;
}

function blobTooLarge(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  const text = toTextField(value);
  return text !== null && text.length > POST_BLOB_MAX;
}

/** Returns an error message, or null when the post input is acceptable. */
export function validatePostInput(input: PostInput, mode: 'create' | 'update'): string | null {
  if (mode === 'create') {
    if (!isBoundedString(input.title, POST_TITLE_MAX)) return 'Title is required (max 300 characters)';
    if (!isBoundedString(input.content, POST_CONTENT_MAX)) return 'Content is required (max 200000 characters)';
  } else {
    if (input.title !== undefined && !isBoundedString(input.title, POST_TITLE_MAX)) return 'Title must be a non-empty string (max 300 characters)';
    if (input.content !== undefined && !isBoundedString(input.content, POST_CONTENT_MAX)) return 'Content must be a non-empty string (max 200000 characters)';
  }
  if (input.excerpt !== undefined && input.excerpt !== null && !isBoundedString(input.excerpt, POST_EXCERPT_MAX, true)) {
    return 'Excerpt is too long (max 1000 characters)';
  }
  if (input.cover_image_url !== undefined && input.cover_image_url !== null && input.cover_image_url !== '' && !isSafePublicUrl(input.cover_image_url)) {
    return 'Cover image URL must be an https URL or root-relative path';
  }
  if (input.scheduled_at !== undefined && input.scheduled_at !== null) {
    const d = new Date(String(input.scheduled_at));
    if (Number.isNaN(d.getTime())) return 'Invalid scheduled_at datetime';
  }
  if (normalizeSeoScore(input.seo_score) === 'invalid') return 'SEO score must be a number between 0 and 100';
  if (blobTooLarge(input.meta_data) || blobTooLarge(input.faqs)) return 'Meta data / FAQs payload is too large';
  if (input.tags !== undefined && normalizeTagNames(input.tags) === null) {
    return 'Tags must be an array of up to 10 names (max 60 characters each)';
  }
  return null;
}

export function validateCategoryName(name: unknown): string | null {
  return isBoundedString(name, CATEGORY_NAME_MAX) ? String(name).trim() : null;
}

export const TAG_NAME_MAX = 60;
export const TAGS_MAX_PER_POST = 10;

/** Normalize a tags payload to deduped display names, or null when invalid. */
export function normalizeTagNames(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > TAGS_MAX_PER_POST) return null;
  const names: string[] = [];
  const seenSlugs = new Set<string>();
  for (const raw of value) {
    if (typeof raw !== 'string') return null;
    const name = raw.trim();
    if (!name || name.length > TAG_NAME_MAX) return null;
    const slug = slugify(name);
    if (!slug || slug.length > CATEGORY_SLUG_MAX || seenSlugs.has(slug)) continue;
    seenSlugs.add(slug);
    names.push(name);
  }
  return names;
}
