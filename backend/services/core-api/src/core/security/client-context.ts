/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Context & IP Identification Utility
 * Extracts real client IP behind Cloudflare and Caddy reverse proxies
 */

import { Context } from 'hono';

export interface ClientContext {
  ipAddress: string;
  userAgent: string;
}

export function extractClientContext(c: Context): ClientContext {
  const cfIp = c.req.header('cf-connecting-ip');
  const xRealIp = c.req.header('x-real-ip');
  const xForwardedFor = c.req.header('x-forwarded-for');

  const ipAddress = (cfIp || xRealIp || xForwardedFor?.split(',')[0] || '127.0.0.1').trim();
  const userAgent = (c.req.header('user-agent') || 'Unknown Client').trim();

  return { ipAddress, userAgent };
}

