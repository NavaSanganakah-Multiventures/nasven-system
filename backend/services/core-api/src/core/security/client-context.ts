/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Context & IP Identification Utility
 * Extracts real client IP behind Cloudflare and Caddy reverse proxies
 */

import { Context } from 'hono';
import { extractClientIp } from './ip-guard';

export interface ClientContext {
  ipAddress: string;
  userAgent: string;
}

export function extractClientContext(c: Context): ClientContext {
  // Forwarded headers are honoured only from a trusted local proxy peer
  // (see ip-guard). An unknown peer yields an empty address rather than a
  // caller-spoofable header value or a fabricated loopback address.
  const ipAddress = extractClientIp(c);
  const userAgent = (c.req.header('user-agent') || 'Unknown Client').trim();

  return { ipAddress, userAgent };
}

