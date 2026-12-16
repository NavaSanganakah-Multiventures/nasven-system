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
    return c.json(
      { success: false, error: { code: e.code, message: e.message } },
      e.status as 400 | 401 | 403 | 404 | 409 | 429 | 502 | 503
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

export function optionalString(body: Body, key: string, max: number): string | undefined {
  const value = body[key];
  if (value === undefined) return undefined;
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
