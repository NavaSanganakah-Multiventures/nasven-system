/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Organization autonomy settings & kill switch
 *
 * The ceiling is the single most important safety control: no policy may run
 * at a level above it, and the kill switch pauses every policy at once.
 */

import { db } from '../../core/db/pool';
import { resolveTimezone } from '../../core/time/org-clock';
import {
  AUTONOMY_LEVELS,
  AutonomyLevel,
  DEFAULT_SETTINGS,
  OrgAiSettings,
  PolicyBlockedError,
  PolicyValidationError,
} from './ai-staff.types';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface SettingsPatch {
  autonomyCeiling?: string;
  timezone?: string;
  defaultLanguage?: string;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  maxActionsPerDay?: number;
  maxCallsPerDay?: number;
  monthlyCostCapPaise?: number;
  killSwitch?: boolean;
}

const clampInt = (value: unknown, min: number, max: number, fallback: number): number => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(Math.trunc(num), min), max);
};

export class AutonomyService {
  /** Reads the org settings, falling back to safe defaults when absent. */
  public static async getSettings(orgId: string): Promise<OrgAiSettings> {
    const res = await db.query(`SELECT * FROM org_ai_settings WHERE org_id = $1 LIMIT 1`, [orgId]);
    const row = res.rows[0];
    if (!row) return { org_id: orgId, ...DEFAULT_SETTINGS };
    return {
      org_id: orgId,
      autonomy_ceiling: (row.autonomy_ceiling as AutonomyLevel) || DEFAULT_SETTINGS.autonomy_ceiling,
      timezone: resolveTimezone(row.timezone),
      default_language: row.default_language || DEFAULT_SETTINGS.default_language,
      quiet_hours_start: String(row.quiet_hours_start || DEFAULT_SETTINGS.quiet_hours_start).slice(0, 5),
      quiet_hours_end: String(row.quiet_hours_end || DEFAULT_SETTINGS.quiet_hours_end).slice(0, 5),
      max_actions_per_day: Number(row.max_actions_per_day ?? DEFAULT_SETTINGS.max_actions_per_day),
      max_calls_per_day: Number(row.max_calls_per_day ?? DEFAULT_SETTINGS.max_calls_per_day),
      monthly_cost_cap_paise: Number(row.monthly_cost_cap_paise ?? DEFAULT_SETTINGS.monthly_cost_cap_paise),
      kill_switch: Boolean(row.kill_switch),
    };
  }

  /** Validates + persists a patch. Unknown autonomy values are rejected loudly. */
  public static async updateSettings(
    orgId: string,
    patch: SettingsPatch,
    userId?: string
  ): Promise<OrgAiSettings> {
    const current = await this.getSettings(orgId);
    const next: OrgAiSettings = { ...current };

    if (patch.autonomyCeiling !== undefined) {
      const ceiling = String(patch.autonomyCeiling).toUpperCase();
      if (!AUTONOMY_LEVELS.includes(ceiling as AutonomyLevel)) {
        throw new PolicyValidationError(
          `autonomyCeiling ${patch.autonomyCeiling} valid nahi — SUGGEST | APPROVE | AUTO | FULL`,
          AUTONOMY_LEVELS.map((level) => `allowed: ${level}`)
        );
      }
      next.autonomy_ceiling = ceiling as AutonomyLevel;
    }
    if (patch.timezone !== undefined) {
      const requested = String(patch.timezone).trim();
      const resolved = resolveTimezone(requested);
      if (requested !== resolved) {
        throw new PolicyValidationError(
          `timezone "${requested}" valid IANA zone nahi (jaise Asia/Kolkata)`
        );
      }
      next.timezone = resolved;
    }
    if (patch.defaultLanguage !== undefined) {
      next.default_language = String(patch.defaultLanguage).slice(0, 8);
    }
    if (patch.quietHoursStart !== undefined) {
      if (!TIME_PATTERN.test(String(patch.quietHoursStart))) {
        throw new PolicyValidationError('quietHoursStart HH:MM format me hona chahiye');
      }
      next.quiet_hours_start = String(patch.quietHoursStart);
    }
    if (patch.quietHoursEnd !== undefined) {
      if (!TIME_PATTERN.test(String(patch.quietHoursEnd))) {
        throw new PolicyValidationError('quietHoursEnd HH:MM format me hona chahiye');
      }
      next.quiet_hours_end = String(patch.quietHoursEnd);
    }
    if (patch.maxActionsPerDay !== undefined) {
      next.max_actions_per_day = clampInt(patch.maxActionsPerDay, 1, 5000, next.max_actions_per_day);
    }
    if (patch.maxCallsPerDay !== undefined) {
      next.max_calls_per_day = clampInt(patch.maxCallsPerDay, 0, 500, next.max_calls_per_day);
    }
    if (patch.monthlyCostCapPaise !== undefined) {
      next.monthly_cost_cap_paise = clampInt(
        patch.monthlyCostCapPaise,
        0,
        100_000_000,
        next.monthly_cost_cap_paise
      );
    }
    if (patch.killSwitch !== undefined) {
      next.kill_switch = Boolean(patch.killSwitch);
    }

    // Single-row settings upsert: replace the row so the write is identical on
    // PostgreSQL and on the in-memory dev store (no partial UPDATE semantics).
    await db.query(`DELETE FROM org_ai_settings WHERE org_id = $1`, [orgId]);
    await db.query(
      `INSERT INTO org_ai_settings (org_id, autonomy_ceiling, timezone, default_language, quiet_hours_start,
        quiet_hours_end, max_actions_per_day, max_calls_per_day, monthly_cost_cap_paise,
        kill_switch, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        orgId,
        next.autonomy_ceiling,
        next.timezone,
        next.default_language,
        next.quiet_hours_start,
        next.quiet_hours_end,
        next.max_actions_per_day,
        next.max_calls_per_day,
        next.monthly_cost_cap_paise,
        next.kill_switch,
        userId || null,
      ]
    );
    return next;
  }

  /** One-button stop for every policy of the org. */
  public static async setKillSwitch(
    orgId: string,
    on: boolean,
    userId?: string
  ): Promise<OrgAiSettings> {
    return this.updateSettings(orgId, { killSwitch: on }, userId);
  }

  /** Throws when the org has paused AI Staff. */
  public static assertNotPaused(settings: OrgAiSettings): void {
    if (settings.kill_switch) throw new PolicyBlockedError();
  }
}
