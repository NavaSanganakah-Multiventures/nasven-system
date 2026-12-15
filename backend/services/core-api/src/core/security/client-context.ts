/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Context & IP Identification Utility
 * Extracts real client IP behind Cloudflare and Caddy reverse proxies
 *
 * Device headers are display/grouping hints only — never credentials:
 *  - X-Device-Id:        opaque client-generated id (one per install/browser)
 *  - X-Client-Platform:  web | android | ios | desktop | api
 *  - X-Device-Name:      optional human label ("Pixel 8", "Office Chrome")
 */

import { Context } from 'hono';
import { extractClientIp } from './ip-guard';

export interface ClientContext {
  ipAddress: string;
  userAgent: string;
  /** Opaque client-generated device identifier. */
  deviceId?: string;
  /** Human-friendly device label supplied by the client. */
  deviceName?: string;
  /** Normalized platform name. */
  platform?: string;
}

// Restricting the charset keeps the value safe to log and render; the length
// bounds stop header abuse. It is deliberately not a secret.
const DEVICE_ID_RE = /^[A-Za-z0-9._:-]{8,128}$/;
const PLATFORMS = new Set(['web', 'android', 'ios', 'desktop', 'api']);

function cleanLabel(value: string | undefined, maxLength: number): string | undefined {
  if (!value) return undefined;
  // Strip control characters so a crafted header cannot break logs or the UI.
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLength);
  return cleaned || undefined;
}

export function extractClientContext(c: Context): ClientContext {
  // Forwarded headers are honoured only from a trusted local proxy peer
  // (see ip-guard). An unknown peer yields an empty address rather than a
  // caller-spoofable header value or a fabricated loopback address.
  const ipAddress = extractClientIp(c);
  const userAgent = (c.req.header('user-agent') || 'Unknown Client').trim();

  const rawDeviceId = (c.req.header('x-device-id') || '').trim();
  const deviceId = DEVICE_ID_RE.test(rawDeviceId) ? rawDeviceId : undefined;

  const rawPlatform = (c.req.header('x-client-platform') || '').trim().toLowerCase();
  const platform = PLATFORMS.has(rawPlatform) ? rawPlatform : undefined;

  return {
    ipAddress,
    userAgent,
    deviceId,
    deviceName: cleanLabel(c.req.header('x-device-name'), 80),
    platform,
  };
}
