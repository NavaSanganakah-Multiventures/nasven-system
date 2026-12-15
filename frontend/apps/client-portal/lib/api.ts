/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal API client.
 *
 * Talks to the NASVEN core API over HTTPS with the shared .nasven.com SSO
 * cookie; every request is org-scoped server-side by the JWT, so this app
 * never needs to know an organization id. Errors are folded into a single
 * result shape so the UI can tell "empty" apart from "failed" and "logged out".
 */

// NASVEN_API_ORIGIN in wrangler.jsonc is template-wide and is NOT read here:
// this app has no next.config rewrites and calls the API origin directly.
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? 'https://api.nasven.com').replace(/\/+$/, '');
export const ACCOUNT_URL = (process.env.NEXT_PUBLIC_ACCOUNT_URL ?? 'https://account.nasven.com').replace(/\/+$/, '');
export const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? 'https://client.nasven.com').replace(/\/+$/, '');

export interface Project {
  id: string;
  client_name: string;
  website_url?: string | null;
  github_repo?: string | null;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProjectEvent {
  id: string;
  event_type?: string;
  title: string;
  detail?: string | null;
  created_at?: string;
}

export interface GithubConnection {
  id: string;
  github_login: string;
  repo_full_name?: string | null;
  status: string;
  connected_at?: string;
}

export interface ScrapeJob {
  id: string;
  target_url: string;
  status: string;
  result_summary?: Record<string, unknown> | null;
  error?: string | null;
  created_at?: string;
  completed_at?: string | null;
}

export interface ProjectDetail {
  project: Project;
  events: ProjectEvent[];
  githubConnections: GithubConnection[];
  scrapeJobs: ScrapeJob[];
}

export interface ApiResult<T> {
  status: number;
  data: T | null;
  error: string | null;
}

const REQUEST_TIMEOUT_MS = 15_000;

/** AbortSignal that fires after `ms`, even where AbortSignal.timeout is missing. */
export function timeoutSignal(ms: number): AbortSignal | undefined {
  if (typeof AbortSignal === 'undefined') return undefined;
  if ('timeout' in AbortSignal) return AbortSignal.timeout(ms);
  if (typeof AbortController === 'undefined') return undefined;
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), ms);
  return controller.signal;
}

/** GET against the core API. Never throws: failures become an empty result. */
export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: timeoutSignal(REQUEST_TIMEOUT_MS),
    });
    const json: any = await res.json().catch(() => null);
    return {
      status: res.status,
      data: (json?.data ?? null) as T | null,
      error: json?.error?.message ?? (res.ok ? null : `HTTP ${res.status}`),
    };
  } catch (err) {
    const timedOut = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      status: 0,
      data: null,
      error: timedOut ? 'सर्वर से समय पर जवाब नहीं आया। फिर कोशिश करें।' : 'नेटवर्क से कनेक्ट नहीं हो पाया।',
    };
  }
}

/** SSO login URL that brings the person back to the portal afterwards. */
export const LOGIN_HREF = `${ACCOUNT_URL}/login?return_to=${encodeURIComponent(`${PORTAL_URL}/`)}`;
