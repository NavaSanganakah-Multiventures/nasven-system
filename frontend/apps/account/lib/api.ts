/**
 * The one place this app talks to the core API.
 *
 * Always https://api.nasven.com — never a local rewrite to 127.0.0.1, which would
 * work on the VPS and mean nothing on Workers. Credentials are always sent: the
 * API sets the session cookie on .nasven.com and the browser drops it otherwise.
 * That cookie is deliberately readable by JS (no HttpOnly) so every subdomain can
 * mirror the same session; see backend/services/core-api/src/core/security/sso-cookie.ts.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? 'https://api.nasven.com';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type Json = Record<string, unknown>;

const DEVICE_ID_KEY = 'nasven_device_id';

/**
 * Stable per-browser device id for the "logged-in devices" screen. Display and
 * grouping only — never a credential. Storage can throw (private mode), in
 * which case we simply omit the headers.
 */
function deviceHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id || !/^[A-Za-z0-9._:-]{8,128}$/.test(id)) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return { 'X-Device-Id': id, 'X-Client-Platform': 'web' };
  } catch {
    return {};
  }
}

/** The API answers errors as { error: { code, message } } or { message }; both are
 *  read here so a page never guesses, and a network failure stays distinguishable
 *  from a rejected password — they need different words on screen. */
export async function postJson<T = Json>(
  path: string,
  body: Json,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
      credentials: 'include',
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'सर्वर तक नहीं पहुँच पाए। कृपया इंटरनेट जाँचकर दोबारा कोशिश कीजिए।',
      0,
      'NETWORK',
    );
  }

  const text = await response.text();
  const parsed: unknown = text ? safeParse(text) : null;

  if (!response.ok) {
    const detail = extractError(parsed);
    throw new ApiError(
      detail.message || 'कुछ गड़बड़ हो गई। दोबारा कोशिश कीजिए।',
      response.status,
      detail.code,
    );
  }

  // A 2xx whose body is not JSON is not a success we can act on. Returning {}
  // here — as this first did — made a broken or empty response look like a valid
  // sign-in, which is the one thing the login page must never do.
  if (parsed === null || typeof parsed !== 'object') {
    throw new ApiError(
      'सर्वर से अधूरा जवाब आया। दोबारा कोशिश कीजिए।',
      response.status,
      'BAD_BODY',
    );
  }

  return parsed as T;
}

/** Same contract as postJson, for GETs (session probe on the login page). */
export async function getJson<T = Json>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
      credentials: 'include',
    });
  } catch {
    throw new ApiError('सर्वर तक नहीं पहुँच पाए।', 0, 'NETWORK');
  }
  const text = await response.text();
  const parsed: unknown = text ? safeParse(text) : null;
  if (!response.ok) {
    const detail = extractError(parsed);
    throw new ApiError(detail.message || 'कुछ गड़बड़ हो गई।', response.status, detail.code);
  }
  if (parsed === null || typeof parsed !== 'object') {
    throw new ApiError('सर्वर से अधूरा जवाब आया।', response.status, 'BAD_BODY');
  }
  return parsed as T;
}

/** Same contract as postJson, for DELETEs (revoke one logged-in device). */
export async function deleteJson<T = Json>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...deviceHeaders() },
      credentials: 'include',
    });
  } catch {
    throw new ApiError('सर्वर तक नहीं पहुँच पाए।', 0, 'NETWORK');
  }
  const text = await response.text();
  const parsed: unknown = text ? safeParse(text) : null;
  if (!response.ok) {
    const detail = extractError(parsed);
    throw new ApiError(detail.message || 'कुछ गड़बड़ हो गई।', response.status, detail.code);
  }
  if (parsed === null || typeof parsed !== 'object') {
    throw new ApiError(
      'सर्वर से अधूरा जवाब आया। दोबारा कोशिश कीजिए।',
      response.status,
      'BAD_BODY',
    );
  }
  return parsed as T;
}

function safeParse(text: string): unknown {
  try { return JSON.parse(text); } catch { return null; }
}

function extractError(body: unknown): { message?: string; code?: string } {
  if (!body || typeof body !== 'object') return {};
  const record = body as Record<string, unknown>;
  const nested = record.error;
  const source =
    nested && typeof nested === 'object'
      ? (nested as Record<string, unknown>)
      : record;
  return {
    message: typeof source.message === 'string' ? source.message : undefined,
    code: typeof source.code === 'string' ? source.code : undefined,
  };
}

/** Only the public site key is delivered to the client. */
export async function registrationSiteKey(signal: AbortSignal): Promise<string> {
  const res = await fetch(API_BASE + '/api/v2/auth/registration-config', {signal, cache:'no-store'});
  if (!res.ok) throw new Error('Verification unavailable');
  const json = await res.json();
  const key = json?.data?.siteKey;
  if (typeof key !== 'string' || !key) throw new Error('Missing widget key');
  return key;
}
