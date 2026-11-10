/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin IP Guard & Client Network Whitelisting Engine
 *
 * Hardening (security review H4 / L5):
 *  - Client-supplied forwarding headers are only trusted when the deployment
 *    actually sits behind Cloudflare (TRUST_CLOUDFLARE_HEADERS=true). Caddy
 *    strips CF-Connecting-IP / X-Real-IP from inbound requests, so the value
 *    used here is the one written by our own edge.
 *  - The allowlist FAILS CLOSED in production: an unset ADMIN_ALLOWED_IPS
 *    denies administrative routes instead of allowing the whole internet.
 *    Set ADMIN_ALLOWED_IPS='*' to explicitly opt out (dev/preview only).
 *  - The emergency rescue key is accepted from a header only (never a query
 *    string, which leaks through logs/referrers) and is compared in constant
 *    time.
 */

import crypto from 'node:crypto';
import { Context } from 'hono';
import { env } from '../config/env';

const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1', 'localhost'];

/**
 * Extracts the real public client IP from the request.
 * Header trust is opt-in: only the values our own edge writes are used.
 */
export function extractClientIp(c: Context): string {
  // 1. Cloudflare (only when the edge is guaranteed to be Cloudflare).
  if (env.TRUST_CLOUDFLARE_HEADERS) {
    const cfConnectingIp = c.req.header('cf-connecting-ip');
    if (cfConnectingIp && cfConnectingIp.trim().length > 0) {
      return normalizeIp(cfConnectingIp);
    }
  }

  // 2. Reverse proxy (Caddy overwrites both headers on the way in).
  const xRealIp = c.req.header('x-real-ip');
  if (xRealIp && xRealIp.trim().length > 0) {
    return normalizeIp(xRealIp);
  }

  const xForwardedFor = c.req.header('x-forwarded-for');
  if (xForwardedFor && xForwardedFor.trim().length > 0) {
    const hops = xForwardedFor.split(',').map((h) => h.trim()).filter(Boolean);
    if (hops.length > 0) return normalizeIp(hops[hops.length - 1]);
  }

  // 3. Direct socket (Hono/node-server exposes the peer address here).
  const socketIp = (c.env as any)?.incoming?.socket?.remoteAddress;
  if (typeof socketIp === 'string' && socketIp.length > 0) {
    return normalizeIp(socketIp);
  }

  return 'unknown';
}

function normalizeIp(value: string): string {
  return value.trim().replace(/^::ffff:/, '');
}

/**
 * Checks if a given client IP is contained within a CIDR subnet (IPv4).
 */
function ipInCidr(ip: string, cidr: string): boolean {
  try {
    const [range, bitsStr] = cidr.split('/');
    if (!range || !bitsStr) return false;
    const bits = parseInt(bitsStr, 10);
    if (isNaN(bits) || bits < 0 || bits > 32) return false;

    const ipToLong = (dot: string): number => {
      const parts = dot.split('.').map(Number);
      if (parts.length !== 4 || parts.some(isNaN)) return 0;
      return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
    };

    const ipLong = ipToLong(ip);
    const rangeLong = ipToLong(range);
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;

    return (ipLong & mask) === (rangeLong & mask);
  } catch {
    return false;
  }
}

/**
 * Validates whether the client IP is allowed under the configured allowlist.
 * Fails closed in production when no allowlist is configured.
 */
export function isIpAllowed(clientIp: string, allowedList: string[]): boolean {
  const normalized = normalizeIp(clientIp);
  const list = (allowedList || []).map((entry) => entry.trim()).filter(Boolean);

  // Explicit, documented opt-out (development / preview environments only).
  if (list.includes('*')) {
    return true;
  }

  const isProduction = env.NODE_ENV === 'production';

  // Loopback is only an implicit pass outside production. In production it
  // must be listed explicitly (it previously let a spoofed header through).
  if (!isProduction && LOOPBACK_ADDRESSES.includes(normalized)) {
    return true;
  }

  if (list.length === 0) {
    return !isProduction;
  }

  for (const pattern of list) {
    const cleanPattern = normalizeIp(pattern);

    if (normalized === cleanPattern) return true;

    // CIDR subnet match (e.g. 103.21.0.0/16)
    if (cleanPattern.includes('/') && ipInCidr(normalized, cleanPattern)) return true;

    // Wildcard prefix match (e.g. 103.21.*)
    if (cleanPattern.endsWith('*') && normalized.startsWith(cleanPattern.slice(0, -1))) {
      return true;
    }
  }

  return false;
}

/**
 * Constant-time string comparison for shared secrets.
 */
export function safeCompare(a: string, b: string): boolean {
  const left = Buffer.from(a || '', 'utf8');
  const right = Buffer.from(b || '', 'utf8');
  if (left.length !== right.length) return false;
  try {
    return crypto.timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

/**
 * Verifies if an emergency bypass / rescue key matches the configured secret.
 * Header only (never a query string) and constant-time.
 */
export function verifyEmergencyRescueKey(c: Context): boolean {
  const configured = (env.ADMIN_EMERGENCY_KEY || '').trim();
  if (configured.length === 0) return false;

  const provided = (c.req.header('x-admin-rescue-key') || '').trim();
  if (provided.length === 0) return false;

  return safeCompare(provided, configured);
}
