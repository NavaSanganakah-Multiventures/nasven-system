/**
 * NASVEN VartaLekh profile service — central user reads (minimal fields
 * only, never credentials), public author lookup, author-profile upsert.
 * Profile `role` is a record field; authorization never reads it.
 */

import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import type { DbQueryResult } from '../../core/adapters/db';
import type { VartalekhAuthorProfileRow } from './types';
import { VartalekhService, type ServiceResult } from './service';
import { sanitizePlainText } from './sanitize';
import { getAuthor as fetchAuthor } from './author-public.service';

export type ProfileMerged = {
  user: Record<string, unknown>;
  profile: VartalekhAuthorProfileRow;
};

type DashboardQuery = (sql: string, params?: unknown[]) => Promise<DbQueryResult>;

class DashboardConflict extends Error {}

// Throw inside the transaction so a uniqueness failure cannot commit earlier writes.
async function dashboardWrite(q: DashboardQuery, sql: string, params: unknown[], message: string) {
  try {
    await q(sql, params);
  } catch (err) {
    if ((err as { code?: string })?.code === '23505') throw new DashboardConflict(message);
    throw err;
  }
}

export class VartalekhProfileService {
  /** Minimal central-user fields — password_hash & tokens never selected. */
  static async getUserMinimal(userId: string): Promise<Record<string, unknown> | null> {
    const res = await db.query(
      'SELECT id, full_name, email, is_superadmin, is_verified, created_at FROM users WHERE id = $1',
      [userId]
    );
    return res.rows.length ? (res.rows[0] as Record<string, unknown>) : null;
  }

  static async getAuthor(idOrUsername: string, viewerId?: string | null) {
    return fetchAuthor(idOrUsername, viewerId);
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
      params.push(sanitizePlainText(input.bio));
      sets.push(`bio = $${params.length}`);
    }
    if (sets.length) {
      sets.push('updated_at = CURRENT_TIMESTAMP');
      params.push(userId);
      try {
        await db.query(
          `UPDATE vartalekh_author_profiles SET ${sets.join(', ')} WHERE user_id = $${params.length}`,
          params
        );
      } catch (err) {
        // Username race lost between clash check and UPDATE: honest 409.
        if ((err as { code?: string })?.code === '23505') {
          return { ok: false, status: 409, message: 'Username already taken' };
        }
        throw err;
      }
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
   * Central name/email and public username changes must commit together.
   * Migration 0111 may reject a private global username claim even when
   * the public-profile precheck finds nothing. Let PostgreSQL arbitrate.
   */
  static async updateDashboardUser(
    userId: string,
    input: { name?: string; email?: string; username?: string }
  ): Promise<ServiceResult<Record<string, unknown>>> {
    const edit = async (q: DashboardQuery): Promise<ServiceResult<Record<string, unknown>>> => {
      const userSql = 'SELECT id, full_name, email, is_superadmin, is_verified, created_at FROM users WHERE id = $1';
      const currentUser = (await q(userSql + ' FOR UPDATE', [userId])).rows[0];
      if (!currentUser) return { ok: false, status: 404, message: 'User not found' };
      if (input.email) {
        const clash = await q('SELECT id FROM users WHERE email = $1', [input.email]);
        if (clash.rows.some((r: Record<string, unknown>) => String(r.id) !== userId)) {
          return { ok: false, status: 409, message: 'Email already in use' };
        }
      }
      if (input.username) {
        const clash = await q(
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
        await dashboardWrite(q, `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`,
          params, 'Email already in use');
      }
      if (input.username !== undefined) {
        await dashboardWrite(q,
          `INSERT INTO vartalekh_author_profiles (user_id, username) VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username, updated_at = CURRENT_TIMESTAMP`,
          [userId, input.username], 'Username already taken');
      }
      const freshUser = (await q(userSql, [userId])).rows[0] ?? currentUser;
      const profileRes = await q('SELECT username, role FROM vartalekh_author_profiles WHERE user_id = $1', [userId]);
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
    };
    try {
      // Existing mock HTTP suites only; real runtimes must fail closed.
      const result = db.isMock && env.NODE_ENV === 'test' && !env.USE_REAL_DB
        ? await edit(db.query.bind(db))
        : await db.transaction(edit);
      if (result.ok) {
        await VartalekhService.logSystem('info', 'vartalekh.users', `user.updated:${userId}`);
      }
      return result;
    } catch (err) {
      if (err instanceof DashboardConflict) return { ok: false, status: 409, message: err.message };
      throw err;
    }
  }
}
