/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Books PDF download controller (split out of cowork-connectors.ts
 * for Rule 12): streams Zoho's accept=pdf binary for an invoice/bill,
 * resolving the organization like the invoice list endpoint.
 */

import { Context } from 'hono';
import { CoworkError } from './cowork.types';
import { resolveZohoOrgId } from './cowork-zoho-org';
import { getZohoBillPdf, getZohoInvoicePdf } from './cowork-zoho-write';
import { fail, userId } from './cowork-http';

export class CoworkZohoPdfController {
  public static async downloadZohoInvoicePdf(c: Context) {
    return CoworkZohoPdfController.downloadZohoPdf(c, 'invoices');
  }

  public static async downloadZohoBillPdf(c: Context) {
    return CoworkZohoPdfController.downloadZohoPdf(c, 'bills');
  }

  private static async downloadZohoPdf(c: Context, kind: 'invoices' | 'bills') {
    try {
      const uid = userId(c);
      const recordId = c.req.param('id') ?? '';
      const requestedOrg = (c.req.query('organization_id') ?? '').trim();
      const orgId = requestedOrg || (await resolveZohoOrgId(uid));
      if (!orgId) {
        throw new CoworkError(
          400,
          'INVALID_INPUT',
          'organization_id चाहिए — Connectors में संगठन चुनकर Save करें या आईडी लिखें'
        );
      }
      const pdf =
        kind === 'invoices'
          ? await getZohoInvoicePdf(uid, orgId, recordId)
          : await getZohoBillPdf(uid, orgId, recordId);
      const filename = `${kind === 'invoices' ? 'invoice' : 'bill'}-${recordId}.pdf`;
      return c.body(pdf.bytes.buffer as ArrayBuffer, 200, {
        'Content-Type': pdf.contentType || 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
      });
    } catch (e) {
      return fail(c, e);
    }
  }
}
