/**
 * NASVEN VartaLekh slug uniqueness (Rule 12 split from service.ts):
 * probe-and-suffix allocation shared by create, update and slug repair.
 * Race safety lives at the DB unique constraint (23505 handled by callers).
 */

import { db } from '../../core/db/pool';
import { ensureUniqueSlug, slugify } from './utils';

export async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
    const root = slugify(base);
    const taken = new Set<string>();
    let candidate = root;
    for (let i = 0; i < 60; i++) {
      const res = await db.query('SELECT id FROM vartalekh_posts WHERE slug = $1', [candidate]);
      const clash = res.rows.some((r: Record<string, unknown>) => !excludeId || String(r.id) !== excludeId);
      if (!clash) return candidate;
      taken.add(candidate);
      candidate = ensureUniqueSlug(root, taken);
    }
    return candidate;
  }
