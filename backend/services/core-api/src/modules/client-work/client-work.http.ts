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

export async function requireProject(id: string, orgId?: string) {
  if (!ID_RE.test(id)) return null;
  return getProject(id, orgId);
}
