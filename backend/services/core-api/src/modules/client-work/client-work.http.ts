/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared HTTP helpers for client-work routers (admin + portal).
 */

import type { Context } from 'hono';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware';
import { getProject } from './client-work.service';

export const fail = (c: Context, status: number, code: string, message: string) =>
  c.json({ success: false, error: { code, message } }, status as 400 | 401 | 403 | 404 | 500 | 503);
export const ok = (c: Context, data: unknown, status = 200) => c.json({ success: true, data }, status as 200 | 201);
export const userOf = (c: Context) => c.get('user') as AuthenticatedUser;

// IDs are opaque (UUIDs in PostgreSQL, rec_* in the mock store); they are
// only ever used as bound SQL parameters, so a charset/length sanity check
// is enough — the lookup itself decides existence.
export const ID_RE = /^[A-Za-z0-9_-]{1,80}$/;

export const isHttpUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Normalizes a user-supplied scrape/website URL for safe server-side fetch:
 * strips embedded credentials (they would otherwise leak into stored rows
 * and portal-visible events) and rejects literal private/loopback/link-local
 * hosts plus internal suffixes (SSRF guard at the API layer; the scraper's
 * own egress controls remain the second line against DNS rebinding).
 * Returns the normalized href, or null when the URL is unacceptable.
 */
export function normalizePublicHttpUrl(v: string): string | null {
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  u.username = '';
  u.password = '';
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
  const ip = host.match(/^(\d{1,3})\.(\d{1,3})\./);
  if (ip) {
    const a = Number(ip[1]);
    const b = Number(ip[2]);
    if (a === 127 || a === 10 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)) {
      return null;
    }
    return u.href;
  }
  if (host.includes(':') && (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd'))) {
    return null;
  }
  return u.href;
}

/** Portal-safe project row: internal notes/creator never leave the admin boundary. */
export function toPortalProject<T extends Record<string, any>>(row: T): Omit<T, 'notes' | 'created_by'> {
  const { notes: _notes, created_by: _creator, ...rest } = row;
  return rest;
}

export async function requireProject(id: string, orgId?: string) {
  if (!ID_RE.test(id)) return null;
  return getProject(id, orgId);
}
