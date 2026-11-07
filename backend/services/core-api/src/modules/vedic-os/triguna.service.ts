/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Samkhya Tri-Guna Psychometric Engine (Rule 12.2)
 * Autonomous Behavioral Scoring & Optimal Enterprise Task Allocation
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';
import type {
  GunaType,
  TaskAllocationRecommendation,
  TrigunaTelemetryInput,
  UserTrigunaProfile,
} from './vedic-os.types';

export class TrigunaService {
  /**
   * Retrieves or initializes a user's Tri-Guna profile.
   */
  public static async getProfile(orgId: string, userId: string): Promise<UserTrigunaProfile> {
    const res = await db.query(
      `SELECT * FROM user_triguna_profiles WHERE org_id = $1 AND user_id = $2`,
      [orgId, userId]
    );

    if (res.rows.length > 0) {
      return res.rows[0] as UserTrigunaProfile;
    }

    const initRes = await db.query(
      `INSERT INTO user_triguna_profiles (
        org_id, user_id, sattva_score, rajas_score, tamas_score, dominant_guna
      ) VALUES ($1, $2, 33.33, 33.33, 33.34, 'SATTVA')
      RETURNING *`,
      [orgId, userId]
    );

    return initRes.rows[0] as UserTrigunaProfile;
  }

  /**
   * Ingests operational telemetry to recalculate the user's Tri-Guna balance.
   */
  public static async recordTelemetry(
    orgId: string,
    input: TrigunaTelemetryInput
  ): Promise<UserTrigunaProfile> {
    const current = await this.getProfile(orgId, input.userId);

    // Delta adjustments based on Samkhya parameters
    let deltaSattva = 0;
    let deltaRajas = 0;
    let deltaTamas = 0;

    if (input.isAccurate && input.taskType === 'STRATEGIC_AUDIT') {
      deltaSattva += 5;
    }

    if (input.responseLatencyMs < 4000 && input.completedOnTime) {
      deltaRajas += 5;
    } else if (input.responseLatencyMs > 15000) {
      deltaTamas += 4;
    }

    const rawSattva = Math.max(5, Number(current.sattva_score) + deltaSattva);
    const rawRajas = Math.max(5, Number(current.rajas_score) + deltaRajas);
    const rawTamas = Math.max(5, Number(current.tamas_score) + deltaTamas);
    const total = rawSattva + rawRajas + rawTamas;

    const sattva = Number(((rawSattva / total) * 100).toFixed(2));
    const rajas = Number(((rawRajas / total) * 100).toFixed(2));
    const tamas = Number((100 - sattva - rajas).toFixed(2));

    let dominantGuna: GunaType = 'SATTVA';
    if (rajas > sattva && rajas > tamas) dominantGuna = 'RAJAS';
    else if (tamas > sattva && tamas > rajas) dominantGuna = 'TAMAS';

    const sampleCount = Number(current.sample_count || 1) + 1;

    const res = await db.query(
      `UPDATE user_triguna_profiles
       SET sattva_score = $1,
           rajas_score = $2,
           tamas_score = $3,
           dominant_guna = $4,
           responsiveness_velocity_ms = $5,
           sample_count = $6,
           last_evaluated_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $7 AND user_id = $8
       RETURNING *`,
      [sattva, rajas, tamas, dominantGuna, input.responseLatencyMs, sampleCount, orgId, input.userId]
    );

    return res.rows[0] as UserTrigunaProfile;
  }

  /**
   * Recommends optimal personnel for a specific enterprise task type.
   */
  public static async recommendTaskAllocation(
    orgId: string,
    taskType: 'STRATEGIC_AUDIT' | 'URGENT_SALES' | 'ROUTINE_OPS'
  ): Promise<TaskAllocationRecommendation[]> {
    const targetGuna: GunaType =
      taskType === 'STRATEGIC_AUDIT' ? 'SATTVA' : taskType === 'URGENT_SALES' ? 'RAJAS' : 'TAMAS';

    const res = await db.query(
      `SELECT p.*, u.full_name, u.email
       FROM user_triguna_profiles p
       JOIN users u ON p.user_id = u.id
       WHERE p.org_id = $1
       ORDER BY CASE
         WHEN $2 = 'SATTVA' THEN p.sattva_score
         WHEN $2 = 'RAJAS' THEN p.rajas_score
         ELSE p.tamas_score
       END DESC
       LIMIT 5`,
      [orgId, targetGuna]
    );

    return res.rows.map((row) => ({
      userId: row.user_id,
      dominantGuna: row.dominant_guna as GunaType,
      suitabilityPercentage: Number(
        targetGuna === 'SATTVA'
          ? row.sattva_score
          : targetGuna === 'RAJAS'
          ? row.rajas_score
          : row.tamas_score
      ),
      rationale: `Optimal resonance for ${taskType}: Dominant Guna is ${row.dominant_guna} with ${row.sattva_score}% Sattva, ${row.rajas_score}% Rajas, ${row.tamas_score}% Tamas.`,
    }));
  }
}

