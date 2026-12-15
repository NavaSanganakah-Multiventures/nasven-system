/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * VartaLekh management client for the Superadmin Console.
 *
 * No new backend surface: every call reuses the existing module endpoints
 * under /api/v1/vartalekh (routes.ts). Admin endpoints sit behind
 * authMiddleware + the module superadmin guard (token isSuperAdmin claim
 * AND users.is_superadmin in DB), which the admin OIDC access token
 * satisfies exactly like the VartaLekh dashboard's own OIDC token does
 * (same CryptoEngine.signAccessToken issuer family).
 */

import { adminFetch } from './admin-api';

const BASE_URL = '/api/v1/vartalekh';

export interface VartalekhStats {
  posts: Array<{ status: string; count: number }>;
  users: Array<{ role: string; count: number }>;
  categories: number;
  totalPosts: number;
  totalUsers: number;
  totalCategories: number;
  pendingReviews: number;
  pendingArtistApplications: number;
}

export interface VartalekhPostRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  author_name?: string;
  author_handle?: string;
  category_id?: string | null;
  category_name?: string;
  category_slug?: string;
  excerpt?: string | null;
  cover_image_url?: string | null;
  visibility?: string | null;
  published_at?: string | null;
  scheduled_at?: string | null;
  needs_review?: boolean;
  pending_updated_at?: string | null;
  pending_ai_reason?: string | null;
  pending_ai_verdict?: string | null;
  ai_review_verdict?: string | null;
  ai_review_reason?: string | null;
  ai_reviewed_at?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export type VartalekhReviewDecision = 'approve' | 'reject';

export type VartalekhCommentStatusFilter = 'pending' | 'approved' | 'rejected' | 'all';
export type VartalekhCommentModerationStatus = 'approved' | 'rejected';

export interface VartalekhComment {
  id: string;
  post_id: string;
  post_title?: string | null;
  author_id?: string | null;
  author_name?: string | null;
  author_handle?: string | null;
  body: string;
  parent_id?: string | null;
  status: string;
  created_at?: string | null;
  [key: string]: unknown;
}

/** Full post row from GET /posts/:id (includes stored excerpt + content). */
export interface VartalekhPostDetail extends VartalekhPostRow {
  content?: string | null;
  author_id?: string | null;
}

/** Partial PUT /posts/:id payload — omitted fields stay unchanged server-side. */
export interface VartalekhPostUpdateInput {
  title?: string;
  excerpt?: string | null;
  cover_image_url?: string | null;
}

export interface VartalekhCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  [key: string]: unknown;
}

export interface VartalekhUser {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  role: string;
  is_superadmin: boolean;
  is_verified: boolean;
  created_at?: string | null;
}

export interface VartalekhSettings {
  site_title: string | null;
  site_description: string | null;
  site_logo: string | null;
  contact_email: string | null;
  social_links: string | null;
  [key: string]: unknown;
}

export interface VartalekhNavigationItem {
  id: string;
  label: string;
  url: string;
  priority: number;
  location: string;
  [key: string]: unknown;
}

export interface VartalekhLog {
  id: string;
  level: string;
  context: string;
  message: string;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface VartalekhArtistApplication {
  id: string;
  user_id: string;
  status: string;
  name?: string | null;
  email?: string | null;
  username?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

type AnyResult<T> = { success: boolean; status: number; data?: T; message?: string };

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<AnyResult<T>> {
  try {
    const res = await adminFetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, status: res.status, message: body?.error || body?.message || `HTTP ${res.status}` };
    }
    return { success: true, status: res.status, data: body as T };
  } catch (err) {
    return { success: false, status: 0, message: err instanceof Error ? err.message : 'Network error' };
  }
}

export const vartalekhAdminApi = {
  getStats: (token: string) => call<VartalekhStats>(token, '/dashboard/stats'),

  listPosts: (token: string, status?: string, q?: string) => {
    const qs = new URLSearchParams();
    if (status && status !== 'ALL') qs.set('status', status);
    if (q) qs.set('q', q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return call<VartalekhPostRow[]>(token, `/dashboard/posts${suffix}`);
  },
  updatePostStatus: (token: string, id: string, status: string) =>
    call(token, `/dashboard/posts/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  // Pending-review queue: approve swaps the author's pending edit of a live
  // Published post live; reject discards it (old version stays live).
  reviewPost: (token: string, id: string, decision: VartalekhReviewDecision) =>
    call(token, `/dashboard/posts/${encodeURIComponent(id)}/review`, {
      method: 'PUT',
      body: JSON.stringify({ decision }),
    }),
  fixPostSlug: (token: string, id: string) =>
    call<{ newSlug: string }>(token, `/posts/${id}/ai-fix-slug`, { method: 'POST', body: JSON.stringify({}) }),
  // Single-post detail (strict-optional auth: a verified superadmin token
  // previews any status). Returns the full stored row — unlike the slim
  // dashboard list, excerpt here is the stored value, not a derived snippet.
  getPost: (token: string, id: string) =>
    call<VartalekhPostDetail>(token, `/posts/${encodeURIComponent(id)}`),
  // Partial edit (title/excerpt/cover only). The author/superadmin gate and
  // status resolution live server-side; omitting `status` leaves it unchanged.
  updatePost: (token: string, id: string, input: VartalekhPostUpdateInput) =>
    call<{ message: string; post?: VartalekhPostDetail }>(token, `/posts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),

  listCategories: (token: string) => call<VartalekhCategory[]>(token, '/categories'),
  createCategory: (token: string, input: { name: string; slug?: string; description?: string | null }) =>
    call(token, '/dashboard/categories', { method: 'POST', body: JSON.stringify(input) }),
  updateCategory: (token: string, id: string, input: { name?: string; slug?: string; description?: string | null }) =>
    call(token, `/dashboard/categories/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteCategory: (token: string, id: string) =>
    call(token, `/dashboard/categories/${id}`, { method: 'DELETE' }),

  // Server pagination: the backend reads page/limit via clampPagination
  // (limit clamped to 100) — an offset param would be silently ignored.
  listUsers: (token: string, page = 1, limit = 25) =>
    call<VartalekhUser[]>(token, `/dashboard/users?page=${page}&limit=${limit}`),
  updateUserRole: (token: string, id: string, role: string) =>
    call(token, `/dashboard/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  updateUser: (token: string, id: string, input: { name?: string; email?: string; username?: string }) =>
    call(token, `/dashboard/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),

  listArtistApplications: (token: string) => call<VartalekhArtistApplication[]>(token, '/dashboard/artist-applications'),
  decideArtistApplication: (token: string, id: string, action: 'approve' | 'reject') =>
    call(token, `/dashboard/artist-applications/${id}/${action}`, { method: 'POST', body: JSON.stringify({}) }),

  getSettings: (token: string) => call<VartalekhSettings>(token, '/dashboard/settings'),
  updateSettings: (token: string, input: Partial<VartalekhSettings>) =>
    call(token, '/dashboard/settings', { method: 'PUT', body: JSON.stringify(input) }),

  listNavigation: (token: string) => call<VartalekhNavigationItem[]>(token, '/navigation'),
  createNavigationItem: (token: string, input: { label: string; url: string; priority?: number; location?: string }) =>
    call(token, '/navigation', { method: 'POST', body: JSON.stringify(input) }),
  updateNavigationItem: (token: string, id: string, input: { label: string; url: string; priority?: number; location?: string }) =>
    call(token, `/navigation/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteNavigationItem: (token: string, id: string) =>
    call(token, `/navigation/${id}`, { method: 'DELETE' }),

  listLogs: (token: string) => call<VartalekhLog[]>(token, '/dashboard/logs'),

  // Comments moderation. Raw array response; page/limit are server-side
  // (limit clamped to 100 server-side — the UI uses 20 per page).
  listDashboardComments: (
    token: string,
    status: VartalekhCommentStatusFilter = 'pending',
    page = 1,
    limit = 20,
  ) => {
    const qs = new URLSearchParams({ status, page: String(page), limit: String(limit) });
    return call<VartalekhComment[]>(token, `/dashboard/comments?${qs.toString()}`);
  },
  moderateComment: (token: string, id: string, status: VartalekhCommentModerationStatus) =>
    call(token, `/dashboard/comments/${encodeURIComponent(id)}/moderate`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  deleteComment: (token: string, id: string) =>
    call(token, `/comments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
