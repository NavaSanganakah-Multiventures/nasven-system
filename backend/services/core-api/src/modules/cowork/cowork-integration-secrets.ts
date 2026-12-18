/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork integration helpers — URL validation and encrypted secret handling
 * shared by integrations service, MCP client and document import.
 */

import { CryptoEngine } from '../../core/security/crypto';
import net from 'node:net';
import { CoworkError } from './cowork.types';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return true;
  if (host.includes(':')) {
    const mapped = host.startsWith('::ffff:') ? host.slice(7) : host;
    if (mapped !== host) return isPrivateHost(mapped);
    return host === '::1' || host === '::' || host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80');
  }
  if (net.isIP(host) === 4) {
    const parts = host.split('.').map((p) => Number(p));
    const [a, b] = parts;
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  if (/^(0[xX][0-9a-fA-F]+|0[0-7]*|\d+)$/.test(host)) return true;
  return false;
}

/** Validates an integration URL: HTTPS everywhere, plain HTTP only on loopback. */
export function safeIntegrationUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new CoworkError(400, 'INVALID_INPUT', 'URL अमान्य है');
  }
  if (url.username || url.password) {
    throw new CoworkError(400, 'INVALID_INPUT', 'URL में उपयोगकर्ता/पासवर्ड नहीं हो सकते');
  }
  const loopback = LOCAL_HOSTS.has(url.hostname);
  if (!loopback && isPrivateHost(url.hostname)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'Niji/local network URL svikarya nahi hai');
  }
  if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) {
    throw new CoworkError(400, 'INVALID_INPUT', 'केवल HTTPS URL स्वीकार्य है');
  }
  return url.toString();
}

export function maskSecret(encrypted: string | null): string {
  if (!encrypted) return '';
  try {
    const plain = CryptoEngine.decryptAes256Gcm(encrypted);
    return plain.length <= 4 ? '••••' : `••••${plain.slice(-4)}`;
  } catch {
    return '••••';
  }
}

export function encryptSecret(value: string | undefined): string | null {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.length > 2000) {
    throw new CoworkError(400, 'INVALID_INPUT', 'गोपनीय मान बहुत लंबा है');
  }
  return CryptoEngine.encryptAes256Gcm(trimmed);
}

/** Decrypts a stored integration secret for an outbound call (never logged). */
export function integrationSecret(encrypted: string | null): string | undefined {
  if (!encrypted) return undefined;
  try {
    return CryptoEngine.decryptAes256Gcm(encrypted);
  } catch {
    return undefined;
  }
}
