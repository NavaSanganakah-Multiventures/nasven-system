/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli Service (save / list per dashboard user)
 */

import { db } from '../../core/db/pool';

export interface KundliInput {
  name: string;
  dateOfBirth: string;
  timeOfBirth: string;
  latitude: number;
  longitude: number;
  timezone: number;
  chartData: unknown;
}

export interface SavedKundli {
  id: string;
  name: string;
  date_of_birth: string;
  time_of_birth: string;
  latitude: number;
  longitude: number;
  timezone: number;
  created_at: string;
}

export function validateKundliInput(body: unknown): body is KundliInput {
  const b = body as KundliInput;
  if (!b || typeof b !== 'object') return false;
  // Type and range matter, not just presence: a string latitude or a 500
  // timezone would be stored happily and only break later calculations.
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  return Boolean(
    typeof b.name === 'string' &&
      b.name.trim().length > 0 &&
      b.name.length <= 120 &&
      typeof b.dateOfBirth === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(b.dateOfBirth) &&
      typeof b.timeOfBirth === 'string' &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(b.timeOfBirth) &&
      finite(b.latitude) &&
      b.latitude >= -90 &&
      b.latitude <= 90 &&
      finite(b.longitude) &&
      b.longitude >= -180 &&
      b.longitude <= 180 &&
      finite(b.timezone) &&
      b.timezone >= -12 &&
      b.timezone <= 14 &&
      b.chartData !== undefined
  );
}

export async function saveKundli(userId: string, input: KundliInput): Promise<{ name: string; dateOfBirth: string }> {
  await db.query(
    `INSERT INTO astrology_kundlis (user_id, name, date_of_birth, time_of_birth, latitude, longitude, timezone, chart_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      userId,
      input.name,
      input.dateOfBirth,
      input.timeOfBirth,
      input.latitude,
      input.longitude,
      input.timezone,
      JSON.stringify(input.chartData),
    ]
  );
  return { name: input.name, dateOfBirth: input.dateOfBirth };
}

export async function listKundlis(userId: string): Promise<SavedKundli[]> {
  const res = await db.query<SavedKundli>(
    `SELECT id, name, date_of_birth, time_of_birth, latitude, longitude, timezone, created_at
       FROM astrology_kundlis
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 200`,
    [userId]
  );
  return res.rows;
}

export async function deleteKundli(userId: string, kundliId: string): Promise<boolean> {
  const res = await db.query<{ id: string }>(
    `DELETE FROM astrology_kundlis
      WHERE id = $1 AND user_id = $2
      RETURNING id`,
    [kundliId, userId]
  );
  return Boolean(res.rows[0]?.id);
}