/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — Service & Database Operations
 */

import { db } from '../../core/db/pool';
import {
  YagyaServiceItem,
  CreateSankalpInput,
  YagyaSankalpRecord,
  CreateDonationInput,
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
    const rand = Math.floor(100000 + Math.random() * 900000);
    const token = `YA-${year}-${rand}`;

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
        input.purpose || 'आरोग्य, सुख-समृद्धि एवं शांति',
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
    const res = await db.query<any>(
      `SELECT s.*, y.name as yagya_name
       FROM yagya_sankalps s
       LEFT JOIN yagya_services y ON s.yagya_id = y.id
       WHERE s.token = $1`,
      [token.trim().toUpperCase()]
    );
    if (res.rows.length === 0) return null;
    return res.rows[0];
  }

  public static async recordDonation(input: CreateDonationInput): Promise<any> {
    const year = new Date().getFullYear();
    const token = `SEVA-${year}-${Math.floor(100000 + Math.random() * 900000)}`;

    const res = await db.query<any>(
      `INSERT INTO yagya_donations (
        token, donor_name, donor_phone, donor_email, amount, seva_type, payment_method, payment_status, utr_number
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'PLEDGED', $8)
      RETURNING *`,
      [
        token,
        input.donorName.trim(),
        input.donorPhone || null,
        input.donorEmail || null,
        input.amount,
        input.sevaType,
        input.paymentMethod || 'UPI',
        input.utrNumber || null,
      ]
    );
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
