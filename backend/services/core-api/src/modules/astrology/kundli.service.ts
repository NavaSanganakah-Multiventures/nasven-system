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
  return Boolean(
    b &&
      b.name &&
      b.dateOfBirth &&
      b.timeOfBirth &&
      b.latitude !== undefined &&
      b.longitude !== undefined &&
      b.timezone !== undefined &&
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