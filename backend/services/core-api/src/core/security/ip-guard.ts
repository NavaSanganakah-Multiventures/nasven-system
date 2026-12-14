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

function ipToLong(dot: string): number | null {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(dot)) return null;
  const parts = dot.split('.').map(Number);
  if (parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function expandIpv6Groups(addr: string): number[] | null {
  try {
    const clean = addr.toLowerCase().replace(/^::ffff:/, '');
    if (!clean.includes(':')) return null;
    const halves = clean.split('::');
    if (halves.length > 2) return null;
    const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
    const right = halves[1] ? halves[1].split(':').filter(Boolean) : [];
    const missing = halves.length === 2 ? 8 - (left.length + right.length) : 0;
    if (missing < 0 || (halves.length === 1 && left.length !== 8)) return null;
    const groups = [...left, ...Array<string>(missing).fill('0'), ...right];
    if (groups.length !== 8) return null;
    const out: number[] = [];
    for (const g of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      out.push(parseInt(g, 16));
    }
    return out;
  } catch {
    return null;
  }
}

function isTrustedProxyPeer(remote: string): boolean {
  // An unknown socket peer (for example a framework bridge that calls
  // app.fetch() with no socket info) is NOT trusted. Treating '' as a proxy
  // let any client pick its own "IP" through cf-connecting-ip / x-forwarded-for
  // and walk past per-IP rate limits and the admin allowlist.
  if (remote === '') return false;
  if (LOOPBACK_IPS.has(remote)) return true;
  return (
    ipInCidr(remote, '10.0.0.0/8') ||
    ipInCidr(remote, '172.16.0.0/12') ||
    ipInCidr(remote, '192.168.0.0/16')
  );
}

/**
 * Extracts the real public client IP from forwarding headers (only when the TCP
 * peer is local/internal proxy infrastructure) or falls back to the socket IP.
 */
export function extractClientIp(c: Context): string {
  const remote = readSocketIp(c);
  if (isTrustedProxyPeer(remote)) {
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
    return remote;
  }

  // Unknown peer (no socket info at all): forwarded headers are caller-
  // controlled, so fail closed with an explicit "unknown" identity instead of
  // inventing 127.0.0.1 (which would also make every client share loopback).
  if (remote === '') return '';

  return remote;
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
  // Only a real loopback socket qualifies. An empty remote is an unknown peer,
  // not localhost: trusting it let header-less clients pass the admin perimeter.
  return remote !== '' && LOOPBACK_IPS.has(remote);
}

/** Checks if an IPv4 or IPv6 address belongs to a CIDR subnet. */
function ipInCidr(ip: string, cidr: string): boolean {
  try {
    const [range, bitsStr] = cidr.split('/');
    if (!range || !bitsStr) return false;
    const bits = parseInt(bitsStr, 10);

    if (range.includes(':') || ip.includes(':')) {
      if (isNaN(bits) || bits < 0 || bits > 128) return false;
      const ipGroups = expandIpv6Groups(ip);
      const rangeGroups = expandIpv6Groups(range);
      if (!ipGroups || !rangeGroups) return false;
      const fullGroups = Math.floor(bits / 16);
      for (let i = 0; i < fullGroups; i += 1) {
        if (ipGroups[i] !== rangeGroups[i]) return false;
      }
      const remBits = bits % 16;
      if (remBits > 0) {
        const mask = (0xffff << (16 - remBits)) & 0xffff;
        if ((ipGroups[fullGroups] & mask) !== (rangeGroups[fullGroups] & mask)) return false;
      }
      return true;
    }

    if (isNaN(bits) || bits < 0 || bits > 32) return false;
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
