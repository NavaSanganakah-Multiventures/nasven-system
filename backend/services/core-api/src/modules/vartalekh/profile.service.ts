/**
 * NASVEN VartaLekh profile service — central user reads (minimal fields
 * only, never credentials), public author lookup, author-profile upsert.
 * Profile `role` is a record field; authorization never reads it.
 */

import { db } from '../../core/db/pool';
import type { VartalekhAuthorProfileRow, VartalekhPostRow } from './types';
import { POST_LIST_SELECT } from './queries';
import { VartalekhService, type ServiceResult } from './service';
import { isUuidLike } from './utils';

export type ProfileMerged = {
  user: Record<string, unknown>;
  profile: VartalekhAuthorProfileRow;
};

export class VartalekhProfileService {
  /** Minimal central-user fields — password_hash & tokens never selected. */
  static async getUserMinimal(userId: string): Promise<Record<string, unknown> | null> {
    const res = await db.query(
      'SELECT id, full_name, email, is_superadmin, is_verified, created_at FROM users WHERE id = $1',
      [userId]
    );
    return res.rows.length ? (res.rows[0] as Record<string, unknown>) : null;
  }

  /** Public author by central UUID or by vartalekh username (source shape). */
  static async getAuthor(idOrUsername: string): Promise<{
    author: Record<string, unknown>;
    posts: VartalekhPostRow[];
  } | null> {
    let userId: string | null = null;
    let profile: VartalekhAuthorProfileRow | null = null;
    if (isUuidLike(idOrUsername)) {
      userId = idOrUsername;
    } else {
      const pres = await db.query(
        'SELECT * FROM vartalekh_author_profiles WHERE username = $1',
        [idOrUsername.toLowerCase()]
      );
      if (pres.rows.length) {
        profile = pres.rows[0] as VartalekhAuthorProfileRow;
        userId = String(profile.user_id);
      }
    }
    if (!userId) return null;
    const user = await VartalekhProfileService.getUserMinimal(userId);
    if (!user) return null;
    if (!profile) {
      const pres = await db.query('SELECT * FROM vartalekh_author_profiles WHERE user_id = $1', [userId]);
      profile = pres.rows.length ? (pres.rows[0] as VartalekhAuthorProfileRow) : null;
    }
    // Slim list select (no content/meta blobs): the author page only renders
    // excerpt cards. The visibility filter keeps private published posts
    // off the public page.
    const postsRes = await db.query(
      `SELECT ${POST_LIST_SELECT}
       WHERE p.author_id = $1 AND p.status = 'Published' AND p.visibility = 'public'
       ORDER BY COALESCE(p.published_at, p.updated_at) DESC LIMIT 100`,
      [userId]
    );
    return {
      author: {
        id: user.id,
        name: user.full_name,
        username: profile?.username ?? null,
        role: profile?.role ?? 'Author',
        bio: profile?.bio ?? null,
        artist_status: profile?.artist_status ?? null,
        created_at: user.created_at,
      },
      posts: postsRes.rows
        .filter((r) => (r as Record<string, unknown>).visibility !== 'private')
        .map((r) => VartalekhService.mapPost(r as Record<string, unknown>)),
    };
  }

  static async ensureProfile(userId: string): Promise<VartalekhAuthorProfileRow | null> {
    const sel = async () => {
      const r = await db.query('SELECT * FROM vartalekh_author_profiles WHERE user_id = $1', [userId]);
      return r.rows.length ? (r.rows[0] as VartalekhAuthorProfileRow) : null;
    };
    const existing = await sel();
    if (existing) return existing;
    try {
      const ins = await db.query(
        `INSERT INTO vartalekh_author_profiles (user_id, role, account_status, violation_count)
         VALUES ($1, 'Author', 'active', 0) RETURNING *`,
        [userId]
      );
      return ins.rows.length ? (ins.rows[0] as VartalekhAuthorProfileRow) : sel();
    } catch {
      return sel(); // lost an insert race — the winning row is authoritative
    }
  }

  static async getProfileMerged(userId: string): Promise<ProfileMerged | null> {
    const user = await VartalekhProfileService.getUserMinimal(userId);
    if (!user) return null;
    const profile = await VartalekhProfileService.ensureProfile(userId);
    if (!profile) return null;
    return {
      user: {
        id: user.id,
        name: user.full_name,
        email: user.email,
        isSuperAdmin: user.is_superadmin === true,
        isVerified: user.is_verified === true,
        created_at: user.created_at,
      },
      profile,
    };
  }

  static async updateProfile(
    userId: string,
    input: { username?: string; bio?: string }
  ): Promise<ServiceResult<ProfileMerged>> {
    const merged = await VartalekhProfileService.getProfileMerged(userId);
    if (!merged) return { ok: false, status: 404, message: 'User not found' };
    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.username !== undefined) {
      const clash = await db.query(
        'SELECT user_id FROM vartalekh_author_profiles WHERE username = $1 AND user_id <> $2',
        [input.username, userId]
      );
      if (clash.rows.length) return { ok: false, status: 409, message: 'Username already taken' };
      params.push(input.username);
      sets.push(`username = $${params.length}`);
    }
    if (input.bio !== undefined) {
      params.push(input.bio);
      sets.push(`bio = $${params.length}`);
    }
    if (sets.length) {
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userId);
      await db.query(
        `UPDATE vartalekh_author_profiles SET ${sets.join(', ')} WHERE user_id = $${params.length}`,
        params
      );
    }
    const fresh = await VartalekhProfileService.getProfileMerged(userId);
    return fresh ? { ok: true, data: fresh } : { ok: false, status: 404, message: 'User not found' };
  }

  /**
   * IMPORTANT: profile.role is a record/display field ONLY. Authorization is
   * always decided by the central token (isSuperAdmin claim + DB
   * users.is_superadmin verify) plus post ownership — assigning a profile
   * role (Editor/Subscriber/Artist/…) never grants or revokes permissions.
   * Upsert: creates the profile row when the user has none yet (username
   * stays NULL, which the schema allows).
   */
  static async setProfileRole(
    userId: string,
    role: string
  ): Promise<ServiceResult<{ user_id: string; role: string }>> {
    const user = await VartalekhProfileService.getUserMinimal(userId);
    if (!user) return { ok: false, status: 404, message: 'User not found' };
    const res = await db.query(
      `INSERT INTO vartalekh_author_profiles (user_id, role) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, updated_at = CURRENT_TIMESTAMP
       RETURNING user_id, role`,
      [userId, role]
    );
    await VartalekhService.logSystem('info', 'vartalekh.users', `user.role_updated:${userId}:${role}`);
    const savedRole = (res.rows[0] as Record<string, unknown> | undefined)?.role;
    return { ok: true, data: { user_id: userId, role: savedRole ? String(savedRole) : role } };
  }

  /**
   * Admin dashboard user edit: name/email land on the central `users` row,
   * username on the vartalekh profile. Conflict checks fetch by the unique
   * value alone and compare ids in JS (race-safe enough with the DB unique
   * constraints as backstop). Returns minimal fields only — never secrets.
   */
  static async updateDashboardUser(
    userId: string,
    input: { name?: string; email?: string; username?: string }
  ): Promise<ServiceResult<Record<string, unknown>>> {
    const currentUser = await VartalekhProfileService.getUserMinimal(userId);
    if (!currentUser) return { ok: false, status: 404, message: 'User not found' };
    if (input.email) {
      const clash = await db.query('SELECT id FROM users WHERE email = $1', [input.email]);
      if (clash.rows.some((r: Record<string, unknown>) => String(r.id) !== userId)) {
        return { ok: false, status: 409, message: 'Email already in use' };
      }
    }
    if (input.username) {
      const clash = await db.query(
        'SELECT user_id FROM vartalekh_author_profiles WHERE username = $1',
        [input.username]
      );
      if (clash.rows.some((r: Record<string, unknown>) => String(r.user_id) !== userId)) {
        return { ok: false, status: 409, message: 'Username already taken' };
      }
    }
    const sets: string[] = [];
    const params: unknown[] = [];
    if (input.name !== undefined) {
      params.push(input.name);
      sets.push(`full_name = $${params.length}`);
    }
    if (input.email !== undefined) {
      params.push(input.email);
      sets.push(`email = $${params.length}`);
    }
    if (sets.length) {
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userId);
      await db.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`, params);
    }
    if (input.username !== undefined) {
      await VartalekhProfileService.ensureProfile(userId);
      await db.query(
        'UPDATE vartalekh_author_profiles SET username = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
        [input.username, userId]
      );
    }
    await VartalekhService.logSystem('info', 'vartalekh.users', `user.updated:${userId}`);
    const freshUser = (await VartalekhProfileService.getUserMinimal(userId)) ?? currentUser;
    const profileRes = await db.query(
      'SELECT username, role FROM vartalekh_author_profiles WHERE user_id = $1',
      [userId]
    );
    const profile = (profileRes.rows[0] ?? {}) as Record<string, unknown>;
    return {
      ok: true,
      data: {
        id: freshUser.id,
        name: freshUser.full_name,
        email: freshUser.email,
        username: profile.username ?? null,
        role: profile.role ?? 'Author',
        is_superadmin: freshUser.is_superadmin === true,
        is_verified: freshUser.is_verified === true,
        created_at: freshUser.created_at,
      },
    };
  }
}
