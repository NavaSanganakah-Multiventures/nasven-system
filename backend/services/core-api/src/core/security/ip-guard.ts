/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin IP Guard & Client Network Whitelisting Engine
 */

import { Context } from 'hono';
import crypto from 'node:crypto';
import { env } from '../config/env';

/**
 * Extracts the real public client IP from HTTP headers or socket.
 * Prioritizes Cloudflare proxy header (cf-connecting-ip) and standard reverse proxies.
 */
export function extractClientIp(c: Context): string {
  const cfConnectingIp = c.req.header('cf-connecting-ip');
  if (cfConnectingIp && cfConnectingIp.trim().length > 0) {
    return cfConnectingIp.trim();
  }

  const xRealIp = c.req.header('x-real-ip');
  if (xRealIp && xRealIp.trim().length > 0) {
    return xRealIp.trim();
  }

  const xForwardedFor = c.req.header('x-forwarded-for');
  if (xForwardedFor && xForwardedFor.trim().length > 0) {
    const firstHop = xForwardedFor.split(',')[0].trim();
    if (firstHop.length > 0) return firstHop;
  }

  return '127.0.0.1';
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
 */
export function isIpAllowed(clientIp: string, allowedList: string[]): boolean {
  // Always permit loopback / local requests for internal operations
  const normalized = clientIp.replace(/^::ffff:/, '');
  if (['127.0.0.1', '::1', 'localhost'].includes(normalized)) {
    return true;
  }

  // If allowlist is empty or wildcard '*', permit all
  if (!allowedList || allowedList.length === 0 || allowedList.includes('*')) {
    return true;
  }

  for (const pattern of allowedList) {
    const cleanPattern = pattern.trim().replace(/^::ffff:/, '');
    if (!cleanPattern) continue;

    // Exact IP match
    if (normalized === cleanPattern) {
      return true;
    }

    // CIDR Subnet match (e.g. 103.21.0.0/16)
    if (cleanPattern.includes('/') && ipInCidr(normalized, cleanPattern)) {
      return true;
    }

    // Wildcard prefix match (e.g. 103.21.*)
    if (cleanPattern.endsWith('*')) {
      const prefix = cleanPattern.slice(0, -1);
      if (normalized.startsWith(prefix)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Verifies if an emergency bypass / rescue key matches configured secret.
 */
export function verifyEmergencyRescueKey(c: Context): boolean {
  if (!env.ADMIN_EMERGENCY_KEY || env.ADMIN_EMERGENCY_KEY.trim().length === 0) {
    return false;
  }

  const headerKey = c.req.header('x-admin-rescue-key');
  const queryKey = c.req.query('admin_rescue_key');
  const provided = headerKey || queryKey;

  return Boolean(provided && timingSafeEquals(provided.trim(), env.ADMIN_EMERGENCY_KEY.trim()));
}

/**
 * Constant-time string comparison. A plain `===` returns as soon as two bytes
 * differ, which leaks the shared prefix length of the rescue key through
 * response timing. Comparing fixed-length digests keeps the work identical for
 * every candidate and cannot throw on mismatched input lengths.
 */
function timingSafeEquals(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}
