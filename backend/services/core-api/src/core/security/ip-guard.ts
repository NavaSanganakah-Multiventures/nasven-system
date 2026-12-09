/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin IP Guard & Client Network Whitelisting Engine
 */

import { Context } from 'hono';
import { env } from '../config/env';
import { CryptoEngine } from './crypto';

const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', '::ffff:7f00:1']);

function readSocketIp(c: Context): string {
  const cEnv = c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined;
  return (cEnv?.incoming?.socket?.remoteAddress || '').replace(/^::ffff:/, '').trim();
}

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

  return readSocketIp(c) || '127.0.0.1';
}

function isDirectLoopback(c: Context): boolean {
  if (
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-real-ip') ||
    c.req.header('x-forwarded-for')
  ) {
    return false;
  }
  const remote = readSocketIp(c);
  return remote === '' || LOOPBACK_IPS.has(remote);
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

    const ipToLong = (dot: string): number | null => {
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(dot)) return null;
      const parts = dot.split('.').map(Number);
      if (parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return null;
      return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
    };

    const ipLong = ipToLong(ip);
    const rangeLong = ipToLong(range);
    if (ipLong === null || rangeLong === null) return false;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;

    return (ipLong & mask) === (rangeLong & mask);
  } catch {
    return false;
  }
}

/**
 * Validates whether the client IP is allowed under the configured allowlist.
 * Never trusts spoofed proxy headers claiming 127.0.0.1 / ::1 when allowlist is set.
 */
export function isIpAllowed(clientIp: string, allowedList: string[]): boolean {
  const normalized = clientIp.replace(/^::ffff:/, '').trim();
  if (!allowedList || allowedList.length === 0 || allowedList.includes('*')) {
    return true;
  }

  for (const pattern of allowedList) {
    const cleanPattern = pattern.trim().replace(/^::ffff:/, '');
    if (!cleanPattern) continue;

    if (normalized === cleanPattern) return true;
    if (cleanPattern.includes('/') && ipInCidr(normalized, cleanPattern)) return true;
    if (cleanPattern.endsWith('*') && normalized.startsWith(cleanPattern.slice(0, -1))) return true;
  }

  return false;
}

/** Authorizes a request IP, allowing unproxied local loopback calls. */
export function isRequestIpAllowed(c: Context, allowedList: string[]): { allowed: boolean; clientIp: string } {
  const clientIp = extractClientIp(c);
  if (isDirectLoopback(c) || isIpAllowed(clientIp, allowedList)) {
    return { allowed: true, clientIp };
  }
  return { allowed: false, clientIp };
}

/**
 * Verifies if an emergency bypass / rescue key matches configured secret.
 */
export function verifyEmergencyRescueKey(c: Context): boolean {
  const expected = env.ADMIN_EMERGENCY_KEY?.trim();
  if (!expected) return false;
  const provided = c.req.header('x-admin-rescue-key')?.trim();
  return CryptoEngine.safeSecretEqual(provided, expected);
}
