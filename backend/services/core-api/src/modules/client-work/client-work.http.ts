/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared HTTP helpers for client-work routers (admin + portal).
 */

import { lookup } from 'node:dns/promises';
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
  let host = rawHost.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  // Dotted-quad IPv6 tails (::ffff:127.0.0.1, 64:ff9b:1::127.0.0.1, expanded
  // 0:0:0:0:0:ffff:127.0.0.1) arrive from resolver rendering without URL
  // normalization — rewrite the tail to hex hextets up front so every check
  // below (mapped/NAT64/6to4/ranges) sees one canonical spelling.
  const dottedTail = host.match(/^(.*:)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (dottedTail) {
    const [a, b, c, d] = dottedTail.slice(2).map(Number);
    const hi = ((a << 8) | b).toString(16);
    const lo = ((c << 8) | d).toString(16);
    host = `${dottedTail[1]}${hi}:${lo}`;
  }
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
    const c = Number(v4[3]);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) || // link-local incl. cloud metadata (169.254.169.254)
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 198 && (b === 18 || b === 19)) || // benchmarking
      (a === 192 && b === 0 && c === 2) || // TEST-NET-1 (documentation)
      (a === 198 && b === 51 && c === 100) || // TEST-NET-2
      (a === 203 && b === 0 && c === 113) || // TEST-NET-3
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
    // IPv4-compatible (::a.b.c.d -> ::7f00:1, deprecated but resolved by some stacks).
    const compatible = host.match(/^::([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (compatible) {
      const hi = parseInt(compatible[1], 16);
      const lo = parseInt(compatible[2], 16);
      if (isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    // Dotted-decimal tails (resolver-rendered mapped/compatible forms, e.g.
    // ::ffff:127.0.0.1 from glibc inet_ntop6) never reach URL normalization
    // on the DNS path, so decode them here instead of the hex regexes above.
    const mappedDotted = host.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
    if (mappedDotted && isBlockedHost(mappedDotted[1])) return true;
    const compatDotted = host.match(/^::(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
    if (compatDotted && isBlockedHost(compatDotted[1])) return true;
    // NAT64 64:ff9b::/96 embeds an IPv4 tail in the last two hextets.
    const nat64 = host.match(/^64:ff9b::([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (nat64) {
      const hi = parseInt(nat64[1], 16);
      const lo = parseInt(nat64[2], 16);
      if (isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    // Expand "::" so range checks see real hextet positions.
    const [head, tail] = host.split('::');
    const h = head ? head.split(':') : [];
    const t = tail !== undefined && tail ? tail.split(':') : [];
    const hextets = [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t];
    const n0 = parseInt(hextets[0], 16);
    if ((n0 & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
    if ((n0 & 0xfe00) === 0xfc00) return true; // unique local fc00::/7
    if ((n0 & 0xff00) === 0xff00) return true; // multicast ff00::/8
    // 6to4 2002::/16 embeds the IPv4 in hextets 2–3 (2002:7f00:0001:: = 127.0.0.1).
    if (parseInt(hextets[0] ?? '', 16) === 0x2002) {
      const hi = parseInt(hextets[1] ?? '', 16);
      const lo = parseInt(hextets[2] ?? '', 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo) && isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    // NAT64 local-use 64:ff9b:1::/48 embeds IPv4 in the last two hextets.
    // Numeric compares: expanded spellings zero-pad hextets (0064:ff9b:0001).
    if (parseInt(hextets[0] ?? '', 16) === 0x64 && parseInt(hextets[1] ?? '', 16) === 0xff9b && parseInt(hextets[2] ?? '', 16) === 1) {
      const hi = parseInt(hextets[6] ?? '', 16);
      const lo = parseInt(hextets[7] ?? '', 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo) && isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    // ::ffff:0:0/96 mapped form (expanded spellings the anchored regex misses).
    if (hextets.slice(0, 5).every((h) => parseInt(h || '0', 16) === 0) && parseInt(hextets[5] ?? '', 16) === 0xffff) {
      const hi = parseInt(hextets[6] ?? '', 16);
      const lo = parseInt(hextets[7] ?? '', 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo) && isBlockedHost(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)) return true;
    }
    // Reserved/documentation/transition ranges (numeric compares so expanded
    // spellings like 2001:0db8:: also match): 2001:db8::/32, 3fff::/20,
    // 5f00::/16, 100::/64, Teredo 2001::/32, benchmarking 2001:2::/48,
    // ORCHID 2001:20::/28.
    const n1 = parseInt(hextets[1] ?? '', 16);
    if (hextets[0] === '2001' && n1 === 0x0db8) return true;
    if (hextets[0] === '3fff' && (n1 & 0xf000) === 0) return true;
    if (hextets[0] === '5f00') return true;
    if (hextets[0] === '100' && hextets[1] === '0' && hextets[2] === '0' && hextets[3] === '0') return true;
    if (hextets[0] === '2001' && n1 === 0) return true;
    if (hextets[0] === '2001' && n1 === 2) return true;
    if (hextets[0] === '2001' && (n1 & 0xfff0) === 0x20) return true;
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

/**
 * DNS-resolution SSRF check for scrape targets: every resolved address must
 * be public. Literal hosts were already vetted by normalizePublicHttpUrl.
 * Fails closed (false) on resolution errors. Residual risk (documented in
 * infrastructure/scraper/README.md): the scraper follows redirects itself
 * and re-resolves DNS, so egress controls on the scraper host remain the
 * second line against rebinding/redirect-to-private.
 */
export async function resolvesToPublicAddress(normalizedUrl: string): Promise<boolean> {
  let host: string;
  try {
    host = new URL(normalizedUrl).hostname.replace(/^\[|\]$/g, '').toLowerCase();
  } catch {
    return false;
  }
  if (isBlockedHost(host)) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return true; // literal, vetted above
  try {
    const addrs = await lookup(host, { all: true, verbatim: true });
    return addrs.length > 0 && addrs.every((a) => {
      // Canonicalize resolver output through the URL parser first: resolvers
      // may render IPv4-mapped IPv6 in dotted form (::ffff:127.0.0.1), which
      // WHATWG normalization would rewrite to the hex form our checks parse.
      let bare = a.address;
      try {
        bare = new URL(`http://[${bare}]`).hostname.replace(/^\[|\]$/g, '');
      } catch {
        /* keep raw address; isBlockedHost still applies */
      }
      return !isBlockedHost(bare);
    });
  } catch {
    return false;
  }
}

/** Portal-safe project row: explicit allowlist, so internal fields never leave the admin boundary. */
export function toPortalProject(row: any) {
  return {
    id: row.id,
    client_name: row.client_name,
    website_url: row.website_url ?? null,
    github_repo: row.github_repo ?? null,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** GitHub `owner/repo` shape with dot-segment rejection (`.`/`..` are not repos). */
export function isValidRepoFullName(v: string): boolean {
  const parts = v.trim().split('/');
  if (parts.length !== 2) return false;
  return parts.every((p) => /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..');
}

export async function requireProject(id: string, orgId?: string) {
  if (!ID_RE.test(id)) return null;
  return getProject(id, orgId);
}
