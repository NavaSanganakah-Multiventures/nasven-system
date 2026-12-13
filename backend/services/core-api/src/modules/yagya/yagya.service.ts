/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — Service & Database Operations
 */

import { db } from '../../core/db/pool';
import {
  YagyaServiceItem,
  CreateSankalpInput,
  YagyaSankalpRecord,
  YagyaTestimonialItem,
} from './yagya.types';

export class YagyaService {
  public static async listServices(): Promise<YagyaServiceItem[]> {
    const res = await db.query<any>(
      `SELECT id, name, tagline, category, shloka, description, benefits, samagri, dakshina, sort_order
       FROM yagya_services
       WHERE is_active = true
       ORDER BY sort_order ASC, name ASC`
    );
    return res.rows.map((r) => ({
      id: r.id,
      name: r.name,
      tagline: r.tagline,
      category: r.category,
      shloka: r.shloka,
      description: r.description,
      benefits: Array.isArray(r.benefits) ? r.benefits : [],
      samagri: r.samagri,
      dakshina: parseFloat(r.dakshina || '0'),
      sort_order: r.sort_order,
    }));
  }

  public static async createSankalp(input: CreateSankalpInput): Promise<YagyaSankalpRecord> {
    const year = new Date().getFullYear();
    // 128-bit random suffix (32 hex chars). The previous 6-digit numeric
    // token had only 900k possibilities and was enumerable via the public
    // token-lookup endpoint, exposing full PII — see security audit
    // 2026-12-13 (plan/security-audit-2026-12-13.md). Format stays
    // YA-{year}-{suffix} and fits token VARCHAR(64); old tokens still match
    // by exact lookup.
    const suffixBytes = new Uint8Array(16);
    crypto.getRandomValues(suffixBytes);
    const suffix = Array.from(suffixBytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const token = `YA-${year}-${suffix}`;

    const res = await db.query<any>(
      `INSERT INTO yagya_sankalps (
        token, user_id, full_name, parent_name, gotra, nakshatra, rashi,
        yagya_id, sankalp_date, phone, purpose, address, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'REGISTERED')
      RETURNING *`,
      [
        token,
        input.userId || null,
        input.fullName.trim(),
        input.parentName.trim(),
        input.gotra.trim(),
        input.nakshatra || null,
        input.rashi || null,
        input.yagyaId,
        input.sankalpDate,
        input.phone.trim(),
        input.purpose || 'मानसिक शांति, स्वाध्याय एवं सात्विक जीवन',
        input.address || null,
      ]
    );

    const s = res.rows[0];
    const sName = await db.query<any>('SELECT name FROM yagya_services WHERE id = $1', [s.yagya_id]);

    return {
      id: s.id,
      token: s.token,
      user_id: s.user_id,
      full_name: s.full_name,
      parent_name: s.parent_name,
      gotra: s.gotra,
      nakshatra: s.nakshatra,
      rashi: s.rashi,
      yagya_id: s.yagya_id,
      yagya_name: sName.rows[0]?.name || s.yagya_id,
      sankalp_date: s.sankalp_date,
      phone: s.phone,
      purpose: s.purpose,
      address: s.address,
      status: s.status,
      created_at: s.created_at,
    };
  }

  public static async getSankalpByToken(token: string): Promise<YagyaSankalpRecord | null> {
    // Explicit column list: never return internal identifiers (user_id,
    // prasad_tracking_id) to the unauthenticated token-lookup caller.
    const res = await db.query<any>(
      `SELECT s.id, s.token, s.full_name, s.parent_name, s.gotra, s.nakshatra,
              s.rashi, s.yagya_id, y.name as yagya_name, s.sankalp_date,
              s.phone, s.purpose, s.address, s.status, s.created_at
       FROM yagya_sankalps s
       LEFT JOIN yagya_services y ON s.yagya_id = y.id
       WHERE s.token = $1`,
      [token.trim().toUpperCase()]
    );
    if (res.rows.length === 0) return null;
    return res.rows[0];
  }

  public static async listTestimonials(): Promise<YagyaTestimonialItem[]> {
    const res = await db.query<any>(
      `SELECT id, name, location, yagya_name, quote, impact, rating
       FROM yagya_testimonials
       WHERE is_approved = true
       ORDER BY created_at DESC LIMIT 10`
    );
    return res.rows;
  }
}
