import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Health probe for load balancers, uptime monitors, systemd, and nginx.
 * GET /api/health -> 200 with a small JSON payload.
 */
export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'ns-official-site',
      environment: process.env.NODE_ENV ?? 'development',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
