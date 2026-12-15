/**
 * NASVEN VartaLekh module — pure helpers (no DB, no I/O).
 * Every rule here is unit-tested in backend/tests/test-vartalekh-*.ts:
 * slug generation/uniqueness, status transitions, username rules,
 * superadmin decision, public-settings filtering.
 */

import {
  POST_STATUSES,
  PROFILE_ROLES,
  PUBLIC_SETTINGS_FIELDS,
  type PostStatus,
  type ProfileRole,
  type VartalekhSettingsRow,
} from './types';
import { CryptoEngine } from '../../core/security/crypto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USERNAME_RE = /^[a-z0-9][a-z0-9_-]*$/;

export function isUuidLike(value: unknown): boolean {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

/**
 * Source-website slugify (unicode-aware), capped; never returns empty.
 * Deviation: the source regex also stripped \p{M} combining marks, which
 * mangles Devanagari (आयुर्वेद -> आयरवद). Marks are kept here so Hindi
 * slugs stay readable; everything else matches the source behaviour.
 */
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

/** First free slug: base, base-2, base-3, ... (pure; DB existence via caller). */
export function ensureUniqueSlug(base: string, taken: ReadonlySet<string>): string {
  const root = slugify(base);
  if (!taken.has(root)) return root;
  for (let n = 2; n <= 9999; n++) {
    const candidate = `${root}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${root}-${Date.now()}`;
}

/**
 * Handle for an author without a chosen username: slugified central name.
 * Cosmetic only (post URLs are looked up by slug, handle uniqueness is not
 * required) — but never empty, and never the generic 'author' while a real
 * name exists. 'author' remains only for a truly nameless fallback row.
 */
export function deriveAuthorHandle(authorName: unknown): string {
  const derived = typeof authorName === 'string' ? slugify(authorName) : '';
  return derived && derived !== 'post' ? derived : 'author';
}

/** Source profile shape: lowercase, whitespace removed. */
export function normalizeUsername(raw: string): string {
  return raw.toLowerCase().trim().replace(/\s+/g, '');
}

/** Returns an error message, or null when the normalized username is valid. */
export function validateUsername(normalized: string): string | null {
  if (normalized.length < 3 || normalized.length > 30) {
    return 'Username must be between 3 and 30 characters';
  }
  if (!USERNAME_RE.test(normalized)) {
    return 'Username may only contain letters, numbers, hyphens and underscores';
  }
  return null;
}

export function isValidPostStatus(value: unknown): value is PostStatus {
  return typeof value === 'string' && (POST_STATUSES as readonly string[]).includes(value);
}

/** Dashboard-assigned profile roles (exact set; record-only, see types.ts). */
export function isValidProfileRole(value: unknown): value is ProfileRole {
  return typeof value === 'string' && (PROFILE_ROLES as readonly string[]).includes(value);
}

/** Basic email shape check for admin user edits (not a deliverability test). */
export function isBasicEmail(value: unknown): boolean {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Create-time status: superadmins may publish immediately; a regular author
 * can only create as 'Draft' or 'Pending Review' — asking for 'Published'
 * or 'Rejected' is held at 'Pending Review' (source behaviour: only
 * Admin-authored posts skipped review; rejection is an admin decision).
 */
export function resolveCreateStatus(requested: unknown, isSuperAdmin: boolean): PostStatus {
  if (!isValidPostStatus(requested)) return isSuperAdmin ? 'Published' : 'Pending Review';
  if (isSuperAdmin) return requested;
  return requested === 'Draft' ? 'Draft' : 'Pending Review';
}

/**
 * Update-time status: undefined = leave unchanged; null = invalid value.
 * - Superadmin may set any valid status, including 'Rejected' from
 *   'Pending Review' or a takedown 'Rejected' from 'Published', and
 *   'Rejected' back to 'Pending Review'/'Published'.
 * - A regular author cannot move a post INTO 'Published' (held at
 *   'Pending Review' — which is also how a 'Rejected' post is resubmitted
 *   for review) and cannot set 'Rejected' on their own post (mapped to
 *   'Pending Review'). Editing an already-published own post must not
 *   silently unpublish it.
 */
export function resolveUpdateStatus(
  requested: unknown,
  currentStatus: string,
  isSuperAdmin: boolean
): PostStatus | undefined | null {
  if (requested === undefined) return undefined;
  if (!isValidPostStatus(requested)) return null;
  if (isSuperAdmin) return requested;
  // Authors cannot set Needs Clarification themselves (AI/admin-driven state);
  // the request is a no-op status-wise (content edits still apply).
  if (requested === 'Needs Clarification') return undefined;
  if (requested === 'Published' || requested === 'Scheduled') {
    // Authors cannot self-publish or self-schedule past review; on an
    // already-live post the request maps back to Published (content edits
    // are captured as pending versions by the service, not applied live).
    return currentStatus === 'Published' && requested === 'Published' ? 'Published' : 'Pending Review';
  }
  if (requested === 'Rejected') return 'Pending Review';
  return requested;
}


/** PG 22P02 (invalid uuid syntax) — callers map it to not-found instead of 500. */
export function isInvalidUuidError(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === '22P02';
}

/** Ownership rule: owner or verified superadmin may manage a post. */
export function canManagePost(
  actor: { userId: string; isSuperAdminVerified: boolean },
  authorId: string
): boolean {
  return actor.userId === authorId || actor.isSuperAdminVerified === true;
}

/**
 * Superadmin decision — mirrors rbac.middleware verifySuperAdminDb:
 * the token claim AND the DB flag must both be true. Never trusted alone.
 */
export function decideSuperAdminAccess(tokenClaim: unknown, dbFlag: unknown): boolean {
  return tokenClaim === true && dbFlag === true;
}

/** Constant-time integration-key check (existing CryptoEngine pattern). */
export function verifyIntegrationKey(
  provided: string | undefined | null,
  expected: string | undefined | null
): boolean {
  return CryptoEngine.safeSecretEqual(provided, expected);
}

/** Clear error for a bad integration author_id; null = author resolved. */
export function integrationAuthorError(authorId: unknown, found: boolean): string | null {
  if (typeof authorId !== 'string' || !authorId.trim()) {
    return 'title, content and author_id are required';
  }
  if (!isUuidLike(authorId)) {
    return 'Invalid author_id: expected a central NASVEN user UUID';
  }
  if (!found) return 'Invalid author_id: no central user exists with this id';
  return null;
}

const PUBLIC_SETTINGS_DEFAULTS = {
  site_title: 'VartaLekh',
  site_description: 'Premium News & Editorial Platform',
  site_logo: null,
  contact_email: 'admin@vartalekh.in',
  social_links: JSON.stringify({ twitter: '', facebook: '', instagram: '', linkedin: '' }),
} as const;

/** Public settings view: whitelisted fields only, source fallback defaults. */
export function toPublicSettings(
  row: VartalekhSettingsRow | null | undefined
): Record<string, string | null> {
  const out: Record<string, string | null> = { ...PUBLIC_SETTINGS_DEFAULTS };
  if (!row) return out;
  for (const field of PUBLIC_SETTINGS_FIELDS) {
    const value = row[field];
    if (value !== undefined && value !== null) out[field] = String(value);
  }
  if (row.site_logo === null) out.site_logo = null;
  return out;
}

/** Strips fences/prose around a JSON object (source lib/ai sanitizeJson). */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  if (!text) return null;
  let cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first !== -1 && last !== -1 && last > first) cleaned = cleaned.slice(first, last + 1);
  try {
    const parsed = JSON.parse(cleaned);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** page/limit clamp: page >= 1, 1 <= limit <= 100 (default 50). */
export function clampPagination(
  pageRaw: unknown,
  limitRaw: unknown
): { page: number; limit: number; offset: number } {
  const pageNum = Number.parseInt(String(pageRaw ?? ''), 10);
  const limitNum = Number.parseInt(String(limitRaw ?? ''), 10);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1;
  const limit = Number.isFinite(limitNum) && limitNum >= 1 ? Math.min(limitNum, 100) : 50;
  return { page, limit, offset: (page - 1) * limit };
}

/** pg returns COUNT/bigint as string — always coerce before responding. */
export function toCount(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** meta_data/faqs arrive as JSON strings (source frontend) or objects. */
export function toTextField(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}
