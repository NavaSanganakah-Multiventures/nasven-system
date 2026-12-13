/**
 * NASVEN VartaLekh module — shared types & constants.
 * Status/role literals mirror the legacy VartaLekh D1 schema (source
 * 0001_initial_schema.ts) so frontend contracts stay familiar.
 */

export const VARTALEKH_BASE_URL = 'https://vartalekh.in';

export const POST_STATUSES = ['Draft', 'Pending Review', 'Published', 'Rejected', 'Scheduled', 'Needs Clarification'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

/** Record-only profile roles (dashboard assignment); never an authorization source. */
export const PROFILE_ROLES = ['Admin', 'Editor', 'Author', 'Artist', 'Subscriber'] as const;
export type ProfileRole = (typeof PROFILE_ROLES)[number];

/** Only these settings fields may ever leave through the public endpoint. */
export const PUBLIC_SETTINGS_FIELDS = [
  'site_title',
  'site_description',
  'site_logo',
  'contact_email',
  'social_links',
] as const;

/** Structural slice of the central auth token this module relies on. */
export interface VartalekhTokenUser {
  userId: string;
  email?: string;
  role?: string;
  isSuperAdmin?: boolean;
  token?: string;
}

export interface VartalekhCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface VartalekhPostRow {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  cover_image_url: string | null;
  author_id: string;
  category_id: string | null;
  status: PostStatus;
  visibility: string;
  published_at: string | null;
  updated_at: string | null;
  seo_score: number | null;
  meta_data: string | null;
  faqs: string | null;
  category_slug?: string | null;
  category_name?: string | null;
  author_name?: string | null;
  author_handle?: string | null;
  scheduled_at?: string | null;
  needs_review?: boolean;
  pending_updated_at?: string | null;
  pending_ai_reason?: string | null;
  pending_ai_verdict?: string | null;
  ai_review_verdict?: string | null;
  ai_review_reason?: string | null;
  ai_reviewed_at?: string | null;
  view_count?: number;
  like_count?: number;
  viewer_liked?: boolean;
  bookmarked_by_me?: boolean;
  tags?: Array<{ slug: string; name: string }>;
  [key: string]: unknown;
}

export interface VartalekhSettingsRow {
  id?: string;
  site_title: string | null;
  site_description: string | null;
  site_logo: string | null;
  contact_email: string | null;
  social_links: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface VartalekhAuthorProfileRow {
  id?: string;
  user_id: string;
  username: string | null;
  bio: string | null;
  role: ProfileRole;
  artist_status: string | null;
  account_status: string;
  violation_count: number;
  artist_verified_at: string | null;
  artist_verified_by: string | null;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

export interface VartalekhNavigationRow {
  id: string;
  label: string;
  url: string;
  priority: number;
  location: string;
  created_at?: string;
  [key: string]: unknown;
}

export interface PostInput {
  title?: string;
  slug?: string;
  content?: string;
  excerpt?: string | null;
  category_id?: string | null;
  category_slug?: string | null;
  cover_image_url?: string | null;
  status?: string;
  visibility?: string;
  seo_score?: number | string | null;
  meta_data?: unknown;
  faqs?: unknown;
  scheduled_at?: string | null;
  tags?: unknown;
}

export interface SettingsInput {
  site_title?: string;
  site_description?: string;
  site_logo?: string | null;
  contact_email?: string;
  social_links?: unknown;
}

export interface NavigationInput {
  label?: string;
  url?: string;
  href?: string;
  priority?: number | string;
  position?: number | string;
  location?: string;
}

export interface PublicPostFilters {
  categorySlug?: string | null;
  search?: string | null;
  page: number;
  limit: number;
}
