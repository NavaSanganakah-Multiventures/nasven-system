/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Unified Customer Ledger Service (Sovereign Cross-Module Mesh - Rule 09)
 * Merges CRM Contacts and Books Invoices into a single unified directory.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import { db } from '../../core/db/pool';
import type { UnifiedCustomer } from './books.types';

export class BooksCustomersService {
  /**
   * Fetches unified customer directory: CRM contacts joined with their live Books billing metrics.
   */
  public static async listUnifiedCustomers(
    orgId: string,
    query?: string
  ): Promise<{ total: number; customers: UnifiedCustomer[] }> {
    let sql = `
      SELECT
        c.id,
        TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS name,
        c.first_name AS "firstName",
        c.last_name AS "lastName",
        c.email,
        c.phone,
        c.lead_status AS "leadStatus",
        COALESCE(c.custom_fields, '{}'::jsonb) AS "customFields",
        c.created_at AS "createdAt",
        COALESCE(SUM(CASE WHEN bi.is_deleted = FALSE THEN bi.total_amount ELSE 0 END), 0)::numeric AS "totalBilled",
        COALESCE(SUM(CASE WHEN bi.is_deleted = FALSE THEN bi.paid_amount ELSE 0 END), 0)::numeric AS "totalPaid",
        COALESCE(SUM(CASE WHEN bi.is_deleted = FALSE AND bi.status != 'PAID' THEN (bi.total_amount - bi.paid_amount) ELSE 0 END), 0)::numeric AS "outstandingBalance",
        COUNT(CASE WHEN bi.is_deleted = FALSE THEN bi.id ELSE NULL END)::int AS "invoiceCount"
      FROM crm_contacts c
      LEFT JOIN books_invoices bi
        ON bi.org_id = c.org_id
       AND (
         bi.contact_id = c.id
         OR (bi.customer_email IS NOT NULL AND c.email IS NOT NULL AND LOWER(bi.customer_email) = LOWER(c.email))
         OR (bi.customer_phone IS NOT NULL AND c.phone IS NOT NULL AND bi.customer_phone = c.phone)
       )
      WHERE c.org_id = $1
    `;

    const params: any[] = [orgId];
    if (query && query.trim()) {
      sql += ` AND (c.first_name ILIKE $2 OR c.last_name ILIKE $2 OR CONCAT(c.first_name, ' ', c.last_name) ILIKE $2 OR c.email ILIKE $2 OR c.phone ILIKE $2)`;
      params.push(`%${query.trim()}%`);
    }

    sql += `
      GROUP BY c.id
      ORDER BY "outstandingBalance" DESC, "totalBilled" DESC, c.created_at DESC
    `;

    const res = await db.query(sql, params);
    const customers: UnifiedCustomer[] = res.rows.map((row: any) => {
      const name = row.name || 'Unnamed Account';
      const email = row.email || null;
      const phone = row.phone || null;
      const customFields = row.customFields || {};
      const gstin = customFields.gstin || customFields.customer_gstin || null;

      return {
        id: row.id,
        name,
        customerName: name,
        firstName: row.firstName,
        lastName: row.lastName,
        email,
        customerEmail: email,
        phone,
        customerPhone: phone,
        customerGstin: gstin,
        leadStatus: row.leadStatus,
        customFields,
        createdAt: row.createdAt,
        totalBilled: Number(row.totalBilled || 0),
        totalPaid: Number(row.totalPaid || 0),
        outstandingBalance: Number(row.outstandingBalance || 0),
        invoiceCount: Number(row.invoiceCount || 0),
        invoicesCount: Number(row.invoiceCount || 0),
      };
    });

    return {
      total: customers.length,
      customers,
    };
  }

  /**
   * Registers a customer in the unified ledger by upserting into crm_contacts (Rule 09).
   *
   * Dedupe key: email (case-insensitive) first, then phone. Without this a second
   * POST from the Books UI created a second crm_contacts row for the same person,
   * so invoices and the 360 profile split across two contacts.
   */
  public static async createOrUpsertCustomer(
    orgId: string,
    body: {
      firstName?: string;
      lastName?: string;
      name?: string;
      email?: string;
      phone?: string;
      gstin?: string;
      address?: string;
      institutionName?: string;
    }
  ): Promise<any> {
    let firstName = (body.firstName || '').trim();
    let lastName = (body.lastName || '').trim();
    if (!firstName && body.name) {
      const parts = body.name.trim().split(/\s+/);
      firstName = parts[0] || 'Customer';
      lastName = parts.slice(1).join(' ');
    }
    if (!firstName) firstName = 'Valued Customer';

    const customFields: Record<string, any> = {
      source: 'BOOKS_DIRECT',
      ...(body.gstin ? { gstin: body.gstin } : {}),
      ...(body.address ? { address: body.address } : {}),
      ...(body.institutionName ? { institutionName: body.institutionName } : {}),
    };

    if (!orgId) throw new Error('orgId is required');

    const email = body.email?.trim().toLowerCase() || null;
    const phone = body.phone?.trim() || null;

    // Index-backed (idx_crm_email / idx_crm_org_phone), deterministic pick.
    const existing = await db.query(
      `SELECT id FROM crm_contacts
        WHERE org_id = $1 AND (
          ($2::text IS NOT NULL AND email IS NOT NULL AND (email = $2 OR email = LOWER($2)))
          OR ($3::text IS NOT NULL AND phone = $3)
        )
        ORDER BY created_at ASC, id ASC LIMIT 1`,
      [orgId, email, phone]
    );

    if (existing.rows.length > 0) {
      // Fill the blanks and merge the Books-only fields; never overwrite a name
      // the CRM owner already curated.
      const updated = await db.query(
        `UPDATE crm_contacts
            SET email = COALESCE(email, $2),
                phone = COALESCE(phone, $3),
                custom_fields = COALESCE(custom_fields, '{}'::jsonb) || $4::jsonb,
                updated_at = CURRENT_TIMESTAMP
          WHERE id = $1 AND org_id = $5
          RETURNING *`,
        [existing.rows[0].id, email, phone, JSON.stringify(customFields), orgId]
      );
      return updated.rows[0];
    }

    const res = await db.query(
      `INSERT INTO crm_contacts (
         org_id, first_name, last_name, email, phone, lead_status, custom_fields
       ) VALUES ($1, $2, $3, $4, $5, 'CONVERTED', $6)
       RETURNING *`,
      [orgId, firstName, lastName || null, email, phone, JSON.stringify(customFields)]
    );
    return res.rows[0];
  }
}
