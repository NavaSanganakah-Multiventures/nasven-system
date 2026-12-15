/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin Web Console IP & Perimeter Access Guard Middleware (Next.js)
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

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

/** Constant-time string compare for the emergency rescue key (audit 2026-12-13). */
function safeSecretEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function isIpAllowed(clientIp: string, allowedList: string[]): boolean {
  const normalized = clientIp.replace(/^::ffff:/, '').trim();
  if (['127.0.0.1', '::1', 'localhost'].includes(normalized)) {
    return true;
  }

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

export function middleware(request: NextRequest) {
  const allowedIpsRaw = process.env.ADMIN_ALLOWED_IPS || '';
  const emergencyKey = process.env.ADMIN_EMERGENCY_KEY || '';

  const allowedIps = allowedIpsRaw
    .split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);

  // If no allowed IPs defined or '*', permit access
  if (allowedIps.length === 0 || allowedIps.includes('*')) {
    return NextResponse.next();
  }

  // Client IP (audit 2026-12-13): on Cloudflare Workers, `cf-connecting-ip`
  // is set by the edge and cannot be spoofed by the client. Never trust
  // `x-real-ip` / `x-forwarded-for` here — they are client-controllable on
  // any path that bypasses the edge, and the previous '127.0.0.1' fallback
  // silently granted the always-allowed loopback. Unknown IP now fails the
  // allowlist check closed (403 below).
  const clientIp =
    request.headers.get('cf-connecting-ip')?.trim() ||
    (request as any).ip ||
    '';

  // Emergency rescue key bypass — header only. The previous ?admin_rescue_key=
  // query-param channel leaked the key into URLs, logs and browser history,
  // and used a timing-unsafe === comparison.
  const providedRescueKey = request.headers.get('x-admin-rescue-key');
  if (emergencyKey && providedRescueKey && safeSecretEqual(providedRescueKey.trim(), emergencyKey.trim())) {
    return NextResponse.next();
  }

  if (isIpAllowed(clientIp, allowedIps)) {
    return NextResponse.next();
  }

  // Unauthorized IP: Return 403 Forbidden
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_IP_RESTRICTED',
          message: 'Access denied: client IP is not authorized for the administrative console.',
        },
      },
      { status: 403 }
    );
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>403 Forbidden - NASVEN Sovereign Security</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0a0a0c; color: #f3f4f6; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
    .card { background: #16161a; border: 1px solid #dc2626; border-radius: 12px; padding: 2.5rem; max-width: 520px; text-align: center; box-shadow: 0 10px 25px rgba(220, 38, 38, 0.2); }
    h1 { color: #ef4444; font-size: 1.5rem; margin-top: 0; }
    p { color: #9ca3af; font-size: 0.95rem; line-height: 1.5; }
    .ip { background: #22222a; color: #f87171; padding: 4px 10px; border-radius: 6px; font-family: monospace; font-size: 1rem; }
    .footer { margin-top: 2rem; font-size: 0.8rem; color: #6b7280; }
  </style>
</head>
<body>
  <div class="card">
    <h1>403 Forbidden: Perimeter IP Restriction</h1>
    <p>Access to the NASVEN Superadmin Console is strictly restricted to authorized administrative networks.</p>
    <p>If you are an authorized administrator traveling or on a dynamic connection, supply your designated Emergency Rescue Key or connect via the secure WireGuard VPN mesh.</p>
    <div class="footer">NAVASANGANAKAH MULTIVENTURES | Sovereign Security Engine</div>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 403,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
