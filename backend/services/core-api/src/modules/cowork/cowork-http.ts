/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared HTTP helpers for cowork controllers — standard envelope:
 * { success:true, data } / { success:false, error:{ code, message } }.
 */

import { Context } from 'hono';
import { CoworkError } from './cowork.types';

export type Body = Record<string, unknown>;

export function fail(c: Context, e: unknown) {
  if (e instanceof CoworkError) {
    // Cloudflare replaces origin 502 responses with its generic "Bad gateway"
    // page, hiding the real reason from users (verified live 2026-12-19 on
    // connector callbacks + upstream errors). Upstream failures therefore
    // go out as 503 — same meaning here, but our message passes through.
    const status = e.status === 502 ? 503 : e.status;
    return c.json(
      { success: false, error: { code: e.code, message: e.message } },
      status as 400 | 401 | 403 | 404 | 409 | 429 | 502 | 503
    );
  }
  throw e;
}

export function ok(c: Context, data: unknown, status = 200) {
  return c.json({ success: true, data }, status as 200 | 201);
}

export async function body(c: Context): Promise<Body> {
  const parsed = await c.req.json().catch(() => null);
  return parsed && typeof parsed === 'object' ? (parsed as Body) : {};
}

export function userId(c: Context): string {
  const user = c.get('user') as { userId?: string } | undefined;
  if (!user?.userId) {
    throw new CoworkError(401, 'UNAUTHORIZED', 'लॉगिन आवश्यक है');
  }
  return user.userId;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function param(c: Context, key: string): string {
  const value = c.req.param(key);
  if (!value) {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} आवश्यक है`);
  }
  if (!UUID_RE.test(value)) {
    throw new CoworkError(404, 'NOT_FOUND', 'रिकॉर्ड नहीं मिला');
  }
  return value;
}

export function requiredString(body: Body, key: string, max: number): string {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} आवश्यक है`);
  }
  if (value.trim().length > max) {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} बहुत लंबा है (अधिकतम ${max} अक्षर)`);
  }
  return value.trim();
}

/** Optional string fields only: null and undefined mean absent; explicit empty strings retain field-specific clear semantics. Boolean and array helpers remain strict. */
export function optionalString(body: Body, key: string, max: number): string | undefined {
  const value = body[key];
  // Absent and explicit null both mean "not provided" — clients send
  // {aiProvider: null} for no-override, which must not 400 the request (L12).
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || value.trim().length > max) {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} अमान्य है`);
  }
  return value.trim();
}

export function stringArray(body: Body, key: string): string[] {
  const value = body[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== 'string' || v.length > 80)) {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} अक्षर-तालिका होनी चाहिए`);
  }
  return value as string[];
}

/**
 * OAuth state cookie for connector start/callback flows.
 * Start is called from the cowork frontend host (cowork.nasven.com, via the
 * /api/v1 rewrite proxy) while the OAuth callback lands on the API host
 * (api.nasven.com). A host-only cookie set on one sibling subdomain is
 * never sent to the other, so the cookie must carry the registrable parent
 * domain (Domain=.nasven.com) in production. Localhost/dev stays host-only.
 */
function stateCookieDomain(c: Context): string {
  let hostname = '';
  try {
    hostname = new URL(c.req.url).hostname.toLowerCase();
  } catch {
    return '';
  }
  if (!hostname || hostname === 'localhost' || hostname.includes(':')) return '';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return '';
  const labels = hostname.split('.').filter(Boolean);
  if (labels.length < 2) return '';
  return `; Domain=.${labels.slice(-2).join('.')}`;
}

export function oauthStateCookie(c: Context, name: string, hashedState: string, secure: boolean): string {
  return `${name}=${hashedState}; HttpOnly; Path=/api/v1/cowork/connectors; Max-Age=600; SameSite=Lax${stateCookieDomain(c)}${secure ? '; Secure' : ''}`;
}
