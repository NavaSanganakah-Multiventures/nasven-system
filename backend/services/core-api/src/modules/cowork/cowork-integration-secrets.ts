/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork integration helpers — URL validation and encrypted secret handling
 * shared by integrations service, MCP client and document import.
 */

import { CryptoEngine } from '../../core/security/crypto';
import { CoworkError } from './cowork.types';
import { assertPublicFetchUrl, isPrivateHost } from './cowork-document-ssrf';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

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

/**
 * Saving an integration: the URL check above plus a DNS answer check, so a
 * public-looking hostname that resolves to a private/metadata address is
 * refused before it is ever stored (async variant of the same rule).
 */
export async function assertSafeIntegrationUrl(raw: string): Promise<string> {
  const safe = safeIntegrationUrl(raw);
  await assertPublicFetchUrl(safe);
  return safe;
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
