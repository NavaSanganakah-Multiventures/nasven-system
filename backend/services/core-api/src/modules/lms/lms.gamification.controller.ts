/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS Gamification Engine Controller
 * Gyan Points (XP), Tapasya Streaks, Tiers, Badges & Leaderboard
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { publicErrorMessage } from '../../core/http/error-response';

export class LmsGamificationController {
  public static async getProfile(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;

    try {
      let res = await db.query(
        'SELECT * FROM lms_gamification_profiles WHERE org_id = $1 AND student_id = $2',
        [orgId, studentId]
      );

      if (res.rows.length === 0) {
        // Initialize Default Profile
        res = await db.query(
          `INSERT INTO lms_gamification_profiles (student_id, org_id, workspace_id, gyan_points, tier_level, tier_title)
           VALUES ($1, $2, 'ws_default', 50, 1, 'जिज्ञासु (Seeker)') RETURNING *`,
          [studentId, orgId]
        );
      }

      const badgesRes = await db.query(
        'SELECT * FROM lms_student_badges WHERE org_id = $1 AND student_id = $2',
        [orgId, studentId]
      );

      return c.json({
        success: true,
        data: {
          ...res.rows[0],
          badges: badgesRes.rows,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'GAMIFICATION_QUERY_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async awardPoints(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const studentId = user?.userId;
    const body = await c.req.json();

    const pointsDelta = Number(body.pointsDelta || 0);
    const reasonCode = body.reasonCode || 'STUDY_ACTIVITY';
    const description = body.description || 'Completed learning activity';
    const logId = `glog_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      // 1. Insert Audit Log
      await db.query(
        `INSERT INTO lms_gamification_logs (log_id, student_id, org_id, workspace_id, points_delta, reason_code, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [logId, studentId, orgId, workspaceId, pointsDelta, reasonCode, description]
      );

      // 2. Update Gamification Profile Points & Tiers
      const profileRes = await db.query(
        `INSERT INTO lms_gamification_profiles (student_id, org_id, workspace_id, gyan_points)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (student_id) DO UPDATE SET
           gyan_points = lms_gamification_profiles.gyan_points + EXCLUDED.gyan_points,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [studentId, orgId, workspaceId, pointsDelta]
      );

      const totalPoints = Number(profileRes.rows[0]?.gyan_points || 0);
      let tierLevel = 1;
      let tierTitle = 'जिज्ञासु (Seeker)';

      if (totalPoints >= 5000) {
        tierLevel = 5;
        tierTitle = 'विद्वान (Scholar Acharya)';
      } else if (totalPoints >= 2500) {
        tierLevel = 4;
        tierTitle = 'आदित्य साधक (Aditya Practitioner)';
      } else if (totalPoints >= 1000) {
        tierLevel = 3;
        tierTitle = 'अन्वेषक (Explorer)';
      } else if (totalPoints >= 300) {
        tierLevel = 2;
        tierTitle = 'साधक (Practitioner)';
      }

      await db.query(
        `UPDATE lms_gamification_profiles SET tier_level = $1, tier_title = $2 WHERE student_id = $3`,
        [tierLevel, tierTitle, studentId]
      );

      return c.json({
        success: true,
        data: {
          pointsAwarded: pointsDelta,
          totalPoints,
          tierLevel,
          tierTitle,
        },
      });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'AWARD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async getLeaderboard(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const limit = Number(c.req.query('limit') || 10);

    try {
      const res = await db.query(
        `SELECT g.*, COALESCE(p.full_name, 'Sadhak') AS student_name, p.avatar_url
         FROM lms_gamification_profiles g
         LEFT JOIN lms_student_profiles p ON g.student_id = p.student_id
         WHERE g.org_id = $1
         ORDER BY g.gyan_points DESC
         LIMIT $2`,
        [orgId, limit]
      );
      return c.json({ success: true, data: { leaderboard: res.rows } });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'LEADERBOARD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async awardBadge(c: Context) {
    const user = c.get('user');
    const orgId = c.get('orgId') || user?.orgId;
    const body = await c.req.json();
    const targetStudentId = body.studentId || user?.userId;

    if (!body.badgeCode || !body.badgeName) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'badgeCode and badgeName are required' } }, 400);
    }

    const awardId = `bdg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const workspaceId = 'ws_default';

    try {
      const res = await db.query(
        `INSERT INTO lms_student_badges (award_id, student_id, org_id, workspace_id, badge_code, badge_name, badge_icon, tier)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (student_id, badge_code) DO NOTHING
         RETURNING *`,
        [awardId, targetStudentId, orgId, workspaceId, body.badgeCode, body.badgeName, body.badgeIcon || 'award', body.tier || 'bronze']
      );

      // Increment badge count on profile
      await db.query(
        `UPDATE lms_gamification_profiles SET unlocked_badges_count = unlocked_badges_count + 1 WHERE student_id = $1`,
        [targetStudentId]
      );

      return c.json({ success: true, data: res.rows[0] || { status: 'already_awarded' } }, 201);
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'BADGE_AWARD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
