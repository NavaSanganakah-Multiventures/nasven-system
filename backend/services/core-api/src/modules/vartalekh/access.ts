/**
 * NASVEN VartaLekh access helpers — public-visibility gate for posts and
 * the settings write-set builder. Pure functions (unit-tested); split out
 * of utils.ts to respect the Rule-12 file-size limit.
 */

import type { SettingsInput } from './types';
import { toTextField } from './utils';

/**
 * Public-visibility gate (M3): a post is world-readable only when it is
 * Published AND not private. Owner / verified superadmin may preview any
 * of their posts (draft, pending, rejected, private) through the detail
 * route; everyone else gets nothing (controller turns false into 404).
 */
export function canViewPost(
  post: { status: string; visibility?: string | null; author_id: string },
  viewer: { userId: string; isSuperAdminVerified: boolean } | null,
  previewOk = false
): boolean {
  if (previewOk) return true; // valid expiring preview token for this post
  if (post.status === 'Published' && post.visibility !== 'private') return true;
  if (viewer && (viewer.isSuperAdminVerified || viewer.userId === post.author_id)) return true;
  return false;
}

export interface SettingsPatch {
  site_title?: string;
  site_description?: string;
  site_logo?: string | null;
  contact_email?: string;
  social_links?: string | null;
}

/**
 * Settings write-set builder (M2 blank-overwrite guard): empty/whitespace
 * site_title, site_description and contact_email are SKIPPED so a blank
 * form field can never wipe a stored value. site_logo and social_links
 * keep empty values allowed (clearing them is a legitimate admin action).
 */
export function buildSettingsPatch(input: SettingsInput): SettingsPatch {
  const patch: SettingsPatch = {};
  const textField = (value: unknown) =>
    typeof value === 'string' && value.trim() !== '' ? value : undefined;
  const title = textField(input.site_title);
  if (title !== undefined) patch.site_title = title;
  const description = textField(input.site_description);
  if (description !== undefined) patch.site_description = description;
  const contact = textField(input.contact_email);
  if (contact !== undefined) patch.contact_email = contact;
  if (input.site_logo !== undefined) patch.site_logo = input.site_logo;
  if (input.social_links !== undefined) patch.social_links = toTextField(input.social_links);
  return patch;
}
