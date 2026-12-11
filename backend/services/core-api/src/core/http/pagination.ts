/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Bounded pagination helpers.
 *
 * Query parameters reach PostgreSQL as LIMIT/OFFSET. Unclamped they are a
 * denial-of-service lever: `?limit=1000000` pulls a whole table, while
 * `?limit=-1` / `?offset=-5` are a negative LIMIT and fail the query with a
 * 500. Every list endpoint therefore clamps through these helpers.
 */

export const DEFAULT_PAGE_LIMIT = 50;
export const MAX_PAGE_LIMIT = 100;

/** Clamps a page size into 1..MAX_PAGE_LIMIT; a bad value falls back. */
export function clampLimit(raw: unknown, fallback = DEFAULT_PAGE_LIMIT, max = MAX_PAGE_LIMIT): number {
  const parsed = Math.trunc(Number(raw));
  if (!Number.isFinite(parsed) || parsed === 0) return fallback;
  return Math.min(Math.max(parsed, 1), max);
}

/** Clamps an offset to zero or more. */
export function clampOffset(raw: unknown): number {
  const parsed = Math.trunc(Number(raw));
  if (!Number.isFinite(parsed) || parsed === 0) return 0;
  return Math.max(parsed, 0);
}
