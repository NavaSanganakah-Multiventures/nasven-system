/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared OAuth 2.0 helpers.
 *
 * Kept separate from the authorize and token services so neither file grows
 * past the modularity limit, and so the scope/PKCE rules are defined once.
 */

import crypto from 'node:crypto';
import { DEFAULT_SCOPE, SUPPORTED_SCOPES } from './oauth-clients.service';
import { OAuthError } from './oauth.errors';

export const AUTHORIZATION_CODE_TTL_MS = 5 * 60 * 1000;
export const TOKEN_TTL_SECONDS = 2 * 60 * 60;
export const MAX_STATE_LENGTH = 512;

export function safeEqual(leftValue: string, rightValue: string): boolean {
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

/** Appends response parameters without disturbing ones already in the URI. */
export function withQuery(
  base: string,
  params: Record<string, string | undefined>
): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value);
  }
  return url.toString();
}

export function parseScope(raw: string | undefined, redirectUri: string, state?: string): string {
  const requested = String(raw || DEFAULT_SCOPE)
    .split(/\s+/)
    .filter(Boolean);

  if (requested.length === 0) return DEFAULT_SCOPE;
  const unique = Array.from(new Set(requested));
  const unsupported = unique.filter(
    (scope) => !(SUPPORTED_SCOPES as readonly string[]).includes(scope)
  );
  if (unsupported.length > 0) {
    throw new OAuthError(
      'invalid_scope',
      `Unsupported scope: ${unsupported.join(', ')}`,
      400,
      redirectUri,
      state
    );
  }
  return unique.join(' ');
}

export function verifyPkce(
  challenge: string,
  method: string | null,
  verifierRaw: string | undefined
): boolean {
  const verifier = String(verifierRaw || '').trim();
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  if (method !== 'S256') return false;
  const digest = crypto.createHash('sha256').update(verifier).digest('base64url');
  return safeEqual(digest, challenge);
}
