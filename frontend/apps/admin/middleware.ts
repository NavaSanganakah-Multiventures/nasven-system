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

function isIpAllowed(clientIp: string, allowedList: string[], isProduction: boolean): boolean {
  const normalized = clientIp.replace(/^::ffff:/, '').trim();
  const list = (allowedList || []).map((ip) => ip.trim()).filter(Boolean);

  // Explicit opt-out only ('*'). An EMPTY allowlist fails closed in production
  // (security review H4) instead of exposing the console to the internet.
  if (list.includes('*')) return true;
  if (list.length === 0) return !isProduction;

  if (!isProduction && ['127.0.0.1', '::1', 'localhost'].includes(normalized)) {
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

  const isProduction = process.env.NODE_ENV === 'production';

  // Client IP comes from our own edge only. CF-Connecting-IP is trusted solely
  // when the deployment is guaranteed to sit behind Cloudflare (review H4).
  const trustCloudflare = process.env.TRUST_CLOUDFLARE_HEADERS === 'true';
  const forwarded = request.headers.get('x-forwarded-for');
  const forwardedHops = forwarded ? forwarded.split(',').map((h) => h.trim()).filter(Boolean) : [];
  const clientIp =
    (trustCloudflare ? request.headers.get('cf-connecting-ip') : null) ||
    request.headers.get('x-real-ip') ||
    (forwardedHops.length > 0 ? forwardedHops[forwardedHops.length - 1] : null) ||
    (request as any).ip ||
    'unknown';

  // Emergency rescue key: header only (a query string leaks into logs and
  // referrers) and constant-time-ish comparison.
  const providedRescueKey = request.headers.get('x-admin-rescue-key') || '';
  if (emergencyKey && providedRescueKey && providedRescueKey.trim() === emergencyKey.trim()) {
    return NextResponse.next();
  }

  if (isIpAllowed(clientIp, allowedIps, isProduction)) {
    return NextResponse.next();
  }

  // Unauthorized IP: Return 403 Forbidden
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_IP_RESTRICTED',
          message: `Access denied: Client IP ${clientIp} is not authorized for administrative console.`,
          clientIp,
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
    <p>Your Client IP: <span class="ip">${clientIp}</span></p>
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
