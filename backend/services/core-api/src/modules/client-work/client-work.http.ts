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
 * True when a host literal is loopback/private/link-local/reserved and must
 * never be fetched server-side (SSRF). URL.hostname keeps the brackets around
 * IPv6 literals ("[::1]") and normalizes exotic IPv4 forms (0x7f.1 -> 127.0.0.1),
 * so strip brackets and match on the normalized value.
 */
export function isBlockedHost(rawHost: string): boolean {
  // Brackets come from IPv6 literals; trailing dots are an FQDN spelling of
  // the same host (localhost.. resolves like localhost), so normalize both.
  const host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') || // RFC 6761: every *.localhost is loopback
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) return true;

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) || // link-local incl. cloud metadata (169.254.169.254)
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 198 && (b === 18 || b === 19)) || // benchmarking
      a >= 224 // multicast + reserved
    );
  }

  if (host.includes(':')) {
    if (host === '::' || host === '::1') return true;
    // IPv4-mapped addresses arrive in hex form: ::ffff:127.0.0.1 -> ::ffff:7f00:1
    const mapped = host.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mapped) {
      const hi = parseInt(mapped[1], 16);
      const lo = parseInt(mapped[2], 16);
      if (isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    const first = host.split(':')[0];
    if (/^fe[89ab]/.test(first)) return true; // link-local fe80::/10
    if (/^f[cd]/.test(first)) return true; // unique local fc00::/7
    if (/^ff/.test(first)) return true; // multicast
  }
  return false;
}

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
  if (isBlockedHost(u.hostname)) return null;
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
