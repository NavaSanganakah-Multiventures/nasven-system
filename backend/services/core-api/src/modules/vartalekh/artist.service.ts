/**
 * NASVEN VartaLekh artist service — applications (author apply + admin
 * decide), artist summary and own-posts list. Mirrors the source
 * routes/artist.ts + dashboard/artist*.ts surface on central users.
 */

import { db } from '../../core/db/pool';
import { VartalekhService, type ServiceResult } from './service';
import { VartalekhProfileService } from './profile.service';
import { toCount, toTextField } from './utils';

export class VartalekhArtistService {
  static async applyArtist(
    userId: string,
    input: { bio?: string; portfolio_links?: unknown; categories?: unknown }
  ): Promise<void> {
    // Approved artists must not re-apply (it would reset artist_status to
    // pending); duplicates pending become a 409 in the controller (P0-11).
    const [prof, existing] = await Promise.all([
      db.query('SELECT artist_status FROM vartalekh_author_profiles WHERE user_id = $1', [userId]),
      db.query(
        "SELECT id FROM vartalekh_artist_applications WHERE user_id = $1 AND status = 'pending' LIMIT 1",
        [userId]
      ),
    ]);
    if (prof.rows[0]?.artist_status === 'approved') throw new Error('ARTIST_ALREADY_APPROVED');
    if (existing.rows.length) throw new Error('ARTIST_APPLICATION_PENDING_EXISTS');
    await db.query(
      `INSERT INTO vartalekh_artist_applications (user_id, bio, portfolio_links, categories, status)
       VALUES ($1, $2, $3, $4, 'pending')`,
      [userId, input.bio ?? null, toTextField(input.portfolio_links ?? []), toTextField(input.categories ?? [])]
    );
    await VartalekhProfileService.ensureProfile(userId);
    await db.query(
      "UPDATE vartalekh_author_profiles SET artist_status = 'pending', updated_at = CURRENT_TIMESTAMP WHERE user_id = $1",
      [userId]
    );
  }

  static async listArtistApplications(): Promise<Array<Record<string, unknown>>> {
    const res = await db.query(
      `SELECT a.*, u.full_name AS name, u.email, p.username
       FROM vartalekh_artist_applications a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN vartalekh_author_profiles p ON p.user_id = a.user_id
       ORDER BY a.created_at DESC LIMIT 100`
    );
    return res.rows as Array<Record<string, unknown>>;
  }

  static async decideArtistApplication(
    id: string,
    action: 'approve' | 'reject',
    adminUserId: string,
    reason?: string
  ): Promise<ServiceResult<{ message: string }>> {
    const cur = await db.query('SELECT user_id, status FROM vartalekh_artist_applications WHERE id = $1', [id]);
    if (!cur.rows.length) return { ok: false, status: 404, message: 'Application not found' };
    // Idempotent decide (P0-11): already-decided applications cannot flip.
    if (String(cur.rows[0].status) !== 'pending') return { ok: false, status: 409, message: 'Application already decided' };
    const targetUserId = String(cur.rows[0].user_id);
    await VartalekhProfileService.ensureProfile(targetUserId);
    if (action === 'approve') {
      await db.query(
        `UPDATE vartalekh_artist_applications
         SET status = 'approved', reviewed_by = $1, reviewed_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND status = 'pending'`,
        [adminUserId, id]
      );
      await db.query(
        `UPDATE vartalekh_author_profiles
         SET role = 'Artist', artist_status = 'approved',
             artist_verified_at = CURRENT_TIMESTAMP, artist_verified_by = $1,
             updated_at = CURRENT_TIMESTAMP WHERE user_id = $2`,
        [adminUserId, targetUserId]
      );
      await VartalekhService.logSystem('info', 'vartalekh.artist', `artist.approved:${id}`);
      return { ok: true, data: { message: 'Application approved' } };
    }
    const note = reason?.trim() || 'Artist application rejected';
    await db.query(
      `UPDATE vartalekh_artist_applications
       SET status = 'rejected', admin_note = $1, reviewed_by = $2,
           reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND status = 'pending'`,
      [note, adminUserId, id]
    );
    await db.query(
      "UPDATE vartalekh_author_profiles SET artist_status = 'rejected', updated_at = CURRENT_TIMESTAMP WHERE user_id = $1",
      [targetUserId]
    );
    await VartalekhService.logSystem('info', 'vartalekh.artist', `artist.rejected:${id}`);
    return { ok: true, data: { message: 'Application rejected' } };
  }

  static async getArtistSummary(userId: string): Promise<Record<string, unknown> | null> {
    const userRes = await db.query(
      `SELECT u.id, u.full_name AS name, p.role, p.artist_status, p.account_status, p.violation_count
       FROM users u
       LEFT JOIN vartalekh_author_profiles p ON p.user_id = u.id
       WHERE u.id = $1`,
      [userId]
    );
    if (!userRes.rows.length) return null;
    const row = userRes.rows[0] as Record<string, unknown>;
    const [postsRes, earnRes] = await Promise.all([
      db.query(
        'SELECT status, COUNT(*)::int AS count FROM vartalekh_posts WHERE author_id = $1 GROUP BY status',
        [userId]
      ),
      db.query(
        `SELECT COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0)::float8 AS total_paid,
              COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0)::float8 AS pending_balance,
              COALESCE(SUM(amount), 0)::float8 AS total_earned
       FROM vartalekh_writer_earnings_ledger WHERE writer_id = $1`,
        [userId]
      ),
    ]);
    const earn = (earnRes.rows[0] ?? {}) as Record<string, unknown>;
    return {
      user: {
        id: row.id,
        name: row.name,
        role: row.role ?? 'Author',
        artist_status: row.artist_status ?? null,
        account_status: row.account_status ?? 'active',
        violation_count: toCount(row.violation_count),
      },
      posts: postsRes.rows.map((r: Record<string, unknown>) => ({
        status: String(r.status ?? 'Unknown'),
        count: toCount(r.count),
      })),
      earnings: {
        total_paid: toCount(earn.total_paid),
        pending_balance: toCount(earn.pending_balance),
        total_earned: toCount(earn.total_earned),
      },
    };
  }

  static async getArtistPosts(userId: string): Promise<Array<Record<string, unknown>>> {
    const res = await db.query(
      `SELECT p.id, p.title, p.slug, p.status, p.published_at, p.updated_at,
              COALESCE(c.name, 'Uncategorized') AS category_name
       FROM vartalekh_posts p
       LEFT JOIN vartalekh_categories c ON c.id = p.category_id
       WHERE p.author_id = $1
       ORDER BY COALESCE(p.published_at, p.updated_at) DESC LIMIT 20`,
      [userId]
    );
    return res.rows as Array<Record<string, unknown>>;
  }
}
