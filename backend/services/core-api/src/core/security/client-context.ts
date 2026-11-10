/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Context & IP Identification Utility
 * Extracts the real client IP through the same hardened logic used by the
 * superadmin perimeter (see core/security/ip-guard.ts — review H4).
 */

import { Context } from 'hono';
import { extractClientIp } from './ip-guard';

export interface ClientContext {
  ipAddress: string;
  userAgent: string;
}

export function extractClientContext(c: Context): ClientContext {
  const ipAddress = extractClientIp(c);
  const userAgent = (c.req.header('user-agent') || 'Unknown Client').trim();

  return { ipAddress, userAgent };
}
