/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Item Master (HSN/SAC + tax rate per item)
 *
 * Why this exists: an invoice line typed by hand is where GST goes wrong.
 * Every billable line now comes from a master that already knows its HSN/SAC
 * and its rate. The invoice still stores a JSONB snapshot of what was billed,
 * so history never mutates when a rate changes.
 */

import { db } from '../../core/db/pool';

export interface BooksItem {
  id: string;
  org_id: string;
  name: string;
  sku: string | null;
  hsn_sac: string | null;
  uom: string;
  rate: string | number;
  gst_rate: string | number;
  cess_rate: string | number;
  is_service: boolean;
  is_active: boolean;
  created_at: string;
}

export interface CreateItemInput {
  name: string;
  sku?: string;
  hsnSac?: string;
  uom?: string;
  rate?: number;
  gstRate?: number;
  cessRate?: number;
  isService?: boolean;
}

const VALID_GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];

export async function listItems(orgId: string, search?: string): Promise<BooksItem[]> {
  const params: any[] = [orgId];
  let sql = `SELECT * FROM books_items WHERE org_id = $1 AND is_active = TRUE`;
  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    sql += ` AND (name ILIKE $2 OR sku ILIKE $2 OR hsn_sac ILIKE $2)`;
  }
  sql += ` ORDER BY name ASC LIMIT 500`;
  const res = await db.query(sql, params);
  return res.rows as BooksItem[];
}

export async function createItem(orgId: string, input: CreateItemInput): Promise<BooksItem> {
  const name = String(input.name || '').trim();
  if (!name) throw new Error('ITEM_INVALID: name is required');

  const gstRate = Number(input.gstRate ?? 18);
  if (!VALID_GST_RATES.includes(gstRate)) {
    throw new Error('ITEM_INVALID: GST rate must be one of 0, 0.25, 3, 5, 12, 18 or 28');
  }

  const res = await db.query(
    `INSERT INTO books_items (org_id, name, sku, hsn_sac, uom, rate, gst_rate, cess_rate, is_service)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (org_id, name) DO UPDATE
       SET sku = EXCLUDED.sku,
           hsn_sac = EXCLUDED.hsn_sac,
           uom = EXCLUDED.uom,
           rate = EXCLUDED.rate,
           gst_rate = EXCLUDED.gst_rate,
           cess_rate = EXCLUDED.cess_rate,
           is_service = EXCLUDED.is_service,
           is_active = TRUE
     RETURNING *`,
    [
      orgId,
      name,
      input.sku?.trim() || null,
      input.hsnSac?.trim() || null,
      input.uom?.trim() || 'NOS',
      Number(input.rate || 0),
      gstRate,
      Number(input.cessRate || 0),
      Boolean(input.isService),
    ]
  );
  return res.rows[0] as BooksItem;
}

export async function deactivateItem(orgId: string, id: string): Promise<boolean> {
  const res = await db.query(
    `UPDATE books_items SET is_active = FALSE WHERE org_id = $1 AND id::text = $2 RETURNING id`,
    [orgId, id]
  );
  return res.rows.length > 0;
}

/**
 * Resolves a line's HSN and GST rate from the master, falling back to the
 * caller's values when the item is not (yet) in the master.
 */
export async function enrichLinesFromMaster(
  orgId: string,
  lines: Array<{ description: string; hsnCode?: string; gstRate?: number }>
): Promise<Array<{ description: string; hsnCode?: string; gstRate?: number }>> {
  if (lines.length === 0) return lines;
  const names = lines.map((line) => line.description).filter(Boolean);
  if (names.length === 0) return lines;

  const res = await db.query(
    `SELECT name, hsn_sac, gst_rate FROM books_items
      WHERE org_id = $1 AND is_active = TRUE AND name = ANY($2::text[])`,
    [orgId, names]
  );
  const master = new Map<string, { hsn_sac: string | null; gst_rate: string | number }>();
  res.rows.forEach((row: any) => master.set(String(row.name), row));

  return lines.map((line) => {
    const hit = master.get(line.description);
    if (!hit) return line;
    return {
      ...line,
      hsnCode: line.hsnCode || hit.hsn_sac || undefined,
      gstRate: line.gstRate ?? Number(hit.gst_rate),
    };
  });
}
