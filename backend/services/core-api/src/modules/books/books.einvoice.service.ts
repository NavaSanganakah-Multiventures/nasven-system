/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — e-Invoice (IRN) and e-Way Bill submission
 *
 * HONEST SCOPE: pushing an invoice to the Invoice Registration Portal needs a
 * GST Suvidha Provider account (ClearTax, Masters India, Cygnet, …). Until
 * that credential exists in the environment, this service builds the exact
 * payload the IRP expects, records the attempt, and leaves the invoice in a
 * MANUAL state that an operator can complete. Nothing here pretends to have
 * filed anything.
 *
 * Required environment for live submission:
 *   GSP_PROVIDER=cleartax|mastersindia|cygnet
 *   GSP_BASE_URL=https://...
 *   GSP_CLIENT_ID=...
 *   GSP_CLIENT_SECRET=...
 *   GSP_GSTIN=...            (the GSTIN registered with the GSP)
 */

import { db } from '../../core/db/pool';
import { round2, stateCodeFromGstin } from './books.gst';
import { getOrgGstProfile } from './books.contact-resolver';
import { getDecryptedCredential } from './books.credentials.service';

export type EInvoiceStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'MANUAL';

export interface EInvoiceAttempt {
  id: string;
  status: EInvoiceStatus;
  provider: string;
  irn: string | null;
  ackNo: string | null;
  message: string;
}

interface IrpItem {
  SlNo: string;
  PrdDesc: string;
  IsServc: 'Y' | 'N';
  HsnCd: string;
  Qty: number;
  UnitPrice: number;
  TotAmt: number;
  AssAmt: number;
  GstRt: number;
  CgstAmt: number;
  SgstAmt: number;
  IgstAmt: number;
  TotItemVal: number;
}

/** Builds the IRP v1.1 style payload from an invoice already in the database. */
export async function buildIrpPayload(orgId: string, invoiceId: string): Promise<Record<string, any>> {
  const profile = await getOrgGstProfile(orgId);
  if (!profile.gstin) {
    throw new Error('EINVOICE_NOT_CONFIGURED: add your organisation GSTIN before raising an e-invoice');
  }

  const res = await db.query(
    `SELECT id, invoice_number, invoice_date, customer_name, customer_gstin, place_of_supply,
            taxable_amount, cgst_amount, sgst_amount, igst_amount, total_amount, tax_amount, line_items
       FROM books_invoices
      WHERE org_id = $1 AND id::text = $2 AND is_deleted = FALSE
      LIMIT 1`,
    [orgId, invoiceId]
  );
  if (res.rows.length === 0) throw new Error('EINVOICE_INVALID: invoice not found');
  const invoice = res.rows[0];

  let lines: any[] = invoice.line_items;
  if (typeof lines === 'string') {
    try { lines = JSON.parse(lines); } catch { lines = []; }
  }

  const items: IrpItem[] = (lines as any[]).map((line, index) => {
    const qty = Number(line.qty ?? 1);
    const rate = Number(line.unitPrice ?? 0);
    const taxable = round2(qty * rate);
    const ratePct = Number(line.gstRate ?? 18);
    return {
      SlNo: String(index + 1),
      PrdDesc: String(line.description || '').slice(0, 300),
      IsServc: 'N',
      HsnCd: String(line.hsnCode || ''),
      Qty: qty,
      UnitPrice: rate,
      TotAmt: taxable,
      AssAmt: taxable,
      GstRt: ratePct,
      CgstAmt: round2(Number(line.cgstAmount || 0)),
      SgstAmt: round2(Number(line.sgstAmount || 0)),
      IgstAmt: round2(Number(line.igstAmount || 0)),
      TotItemVal: round2(taxable + Number(line.cgstAmount || 0) + Number(line.sgstAmount || 0) + Number(line.igstAmount || 0)),
    };
  });

  const invoiceDate = String(invoice.invoice_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const [year, month, day] = invoiceDate.split('-');

  return {
    Version: '1.1',
    TranDtls: { TaxSch: 'GST', SupTyp: 'B2B', RegRev: 'N', IgstOnIntra: 'N' },
    DocDtls: {
      Typ: 'INV',
      No: String(invoice.invoice_number).slice(0, 16),
      Dt: `${day}/${month}/${year}`,
    },
    SellerDtls: {
      Gstin: profile.gstin,
      LglNm: profile.legalName || 'NAVASANGANAKAH MULTIVENTURES',
      Loc: 'Rajgarh',
      Pin: 465677,
      Stcd: profile.stateCode || stateCodeFromGstin(profile.gstin) || '23',
    },
    BuyerDtls: {
      Gstin: invoice.customer_gstin || 'URP',
      LglNm: String(invoice.customer_name || '').slice(0, 100),
      Pos: invoice.place_of_supply || stateCodeFromGstin(invoice.customer_gstin) || '23',
      Stcd: invoice.place_of_supply || stateCodeFromGstin(invoice.customer_gstin) || '23',
    },
    ItemList: items,
    ValDtls: {
      AssVal: round2(Number(invoice.taxable_amount || 0)),
      CgstVal: round2(Number(invoice.cgst_amount || 0)),
      SgstVal: round2(Number(invoice.sgst_amount || 0)),
      IgstVal: round2(Number(invoice.igst_amount || 0)),
      TotInvVal: round2(Number(invoice.total_amount || 0) + Number(invoice.tax_amount || 0)),
    },
  };
}

/**
 * A provider is usable when the organisation has connected its own credential,
 * or when the platform itself is configured through the environment. The
 * organisation's credential always wins — the keys belong to the taxpayer.
 */
async function resolveProvider(orgId: string): Promise<{
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  gstin: string;
  provider: string;
} | null> {
  const own = await getDecryptedCredential(orgId, undefined, 'PRODUCTION').catch(() => null);
  if (own?.baseUrl && own?.clientId && own?.clientSecret) {
    return {
      baseUrl: own.baseUrl,
      clientId: own.clientId,
      clientSecret: own.clientSecret,
      gstin: own.gstin,
      provider: own.providerName || own.provider,
    };
  }
  if (process.env.GSP_BASE_URL && process.env.GSP_CLIENT_ID && process.env.GSP_CLIENT_SECRET) {
    return {
      baseUrl: process.env.GSP_BASE_URL,
      clientId: process.env.GSP_CLIENT_ID,
      clientSecret: process.env.GSP_CLIENT_SECRET,
      gstin: String(process.env.GSP_GSTIN || ''),
      provider: process.env.GSP_PROVIDER || 'GSP',
    };
  }
  return null;
}

async function recordAttempt(
  orgId: string,
  invoiceId: string,
  documentType: string,
  status: EInvoiceStatus,
  payload: any,
  response: any,
  extra: { irn?: string | null; ackNo?: string | null; errorMessage?: string | null; provider: string }
): Promise<string> {
  const res = await db.query(
    `INSERT INTO books_einvoice_logs
       (org_id, invoice_id, document_type, provider, status, request_payload, response_payload,
        irn, ack_no, ack_date, error_message)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11)
     RETURNING id`,
    [
      orgId,
      invoiceId,
      documentType,
      extra.provider,
      status,
      JSON.stringify(payload || {}),
      JSON.stringify(response || {}),
      extra.irn || null,
      extra.ackNo || null,
      status === 'SUCCESS' ? new Date().toISOString() : null,
      extra.errorMessage || null,
    ]
  );
  return res.rows[0].id;
}

/**
 * Submits an invoice for an IRN.
 * Without GSP credentials it records a MANUAL attempt — never a fake success.
 */
export async function generateEInvoice(orgId: string, invoiceId: string): Promise<EInvoiceAttempt> {
  const payload = await buildIrpPayload(orgId, invoiceId);
  const configured = await resolveProvider(orgId);
  const provider = configured?.provider || 'NONE';

  if (!configured) {
    const id = await recordAttempt(orgId, invoiceId, 'INVOICE', 'MANUAL', payload, {}, {
      provider: 'NONE',
      errorMessage: 'GSP credentials are not configured; payload stored for manual upload.',
    });
    return {
      id,
      status: 'MANUAL',
      provider: 'NONE',
      irn: null,
      ackNo: null,
      message: 'GSP not configured. Payload saved — upload it from the GSP portal, then record the IRN.',
    };
  }

  try {
    const response = await fetch(`${configured.baseUrl.replace(/\/$/, '')}/einvoice/type/GENERATE/INV`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        client_id: configured.clientId,
        client_secret: configured.clientSecret,
        gstin: configured.gstin,
      },
      body: JSON.stringify({ payload }),
    });
    const json: any = await response.json().catch(() => ({}));

    if (!response.ok || !json?.Irn) {
      const id = await recordAttempt(orgId, invoiceId, 'INVOICE', 'FAILED', payload, json, {
        provider,
        errorMessage: String(json?.ErrorDetails?.[0]?.ErrorMessage || `HTTP ${response.status}`).slice(0, 500),
      });
      return { id, status: 'FAILED', provider, irn: null, ackNo: null, message: 'The IRP rejected the invoice.' };
    }

    const irn = String(json.Irn);
    const ackNo = json.AckNo ? String(json.AckNo) : null;
    const id = await recordAttempt(orgId, invoiceId, 'INVOICE', 'SUCCESS', payload, json, {
      provider, irn, ackNo,
    });

    await db.query(
      `UPDATE books_invoices
          SET irn = $1, ack_no = $2, ack_date = CURRENT_TIMESTAMP, signed_qr = $3
        WHERE org_id = $4 AND id::text = $5`,
      [irn, ackNo, json.SignedQRCode || null, orgId, invoiceId]
    );

    return { id, status: 'SUCCESS', provider, irn, ackNo, message: 'e-Invoice generated.' };
  } catch (err: any) {
    const id = await recordAttempt(orgId, invoiceId, 'INVOICE', 'FAILED', payload, {}, {
      provider,
      errorMessage: String(err?.message || 'network error').slice(0, 500),
    });
    return { id, status: 'FAILED', provider, irn: null, ackNo: null, message: 'Could not reach the GSP.' };
  }
}

/** Lists e-invoice attempts for the organisation (audit trail). */
export async function listEInvoiceLogs(orgId: string, limit = 50) {
  const res = await db.query(
    `SELECT id, invoice_id, document_type, provider, status, irn, ack_no, error_message, attempts, created_at
       FROM books_einvoice_logs
      WHERE org_id = $1
      ORDER BY created_at DESC
      LIMIT $2`,
    [orgId, Math.min(Number(limit) || 50, 200)]
  );
  return res.rows;
}

/** Records an IRN obtained manually from the GSP portal. */
export async function recordManualIrn(
  orgId: string,
  invoiceId: string,
  irn: string,
  ackNo?: string
): Promise<boolean> {
  if (!irn?.trim()) throw new Error('EINVOICE_INVALID: irn is required');
  const res = await db.query(
    `UPDATE books_invoices
        SET irn = $1, ack_no = $2, ack_date = CURRENT_TIMESTAMP
      WHERE org_id = $3 AND id::text = $4 AND is_deleted = FALSE
      RETURNING id`,
    [irn.trim(), ackNo?.trim() || null, orgId, invoiceId]
  );
  return res.rows.length > 0;
}
