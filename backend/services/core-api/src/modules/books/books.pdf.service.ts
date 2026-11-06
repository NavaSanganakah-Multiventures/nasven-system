/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Books Module — Sovereign GST Tax Invoice Document Renderer
 */

import type { BooksInvoice, InvoiceLineItem } from './books.types';

export class BooksPdfService {
  public static renderInvoiceHtml(
    invoice: BooksInvoice,
    autoPrint = false
  ): string {
    const rawItems = Array.isArray(invoice.line_items)
      ? invoice.line_items
      : JSON.parse((invoice.line_items as string) || '[]');
    const items: InvoiceLineItem[] = rawItems;

    const subtotal = Number(invoice.subtotal_amount || invoice.total_amount || 0);
    const tax = Number(invoice.tax_amount || 0);
    const grandTotal = subtotal + tax;
    const paid = Number(invoice.paid_amount || 0);
    const balance = Math.max(0, grandTotal - paid);
    const cgst = (tax / 2).toFixed(2);
    const sgst = (tax / 2).toFixed(2);

    const rowsHtml = items
      .map(
        (it, idx) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${idx + 1}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0;">
            <strong>${it.description || 'Consulting / Software Service'}</strong>
          </td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${it.hsnCode || '998313'}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">${it.qty || 1}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${Number(it.unitPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          <td style="padding: 10px; border-bottom: 1px solid #e2e8f0; text-align: right;">₹${(Number(it.qty || 1) * Number(it.unitPrice || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>`
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>GST Invoice - ${invoice.invoice_number}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; margin: 0; padding: 20px; font-size: 13px; line-height: 1.5; }
    .inv-container { max-width: 800px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 8px; padding: 28px; background: #fff; }
    .header-table { width: 100%; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
    .brand-title { font-size: 24px; font-weight: 800; color: #0f172a; letter-spacing: -0.5px; }
    .brand-sub { font-size: 12px; color: #475569; }
    .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; margin-bottom: 20px; }
    table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    table.data-table th { background: #f1f5f9; padding: 10px; border-bottom: 2px solid #cbd5e1; text-align: left; font-size: 11px; text-transform: uppercase; color: #475569; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 11px; }
    .badge-paid { background: #dcfce7; color: #15803d; }
    .badge-partial { background: #fef9c3; color: #854d0e; }
    .badge-issued { background: #e0f2fe; color: #0369a1; }
    .footer-sign { margin-top: 40px; display: flex; justify-content: space-between; align-items: flex-end; }
  </style>
  ${autoPrint ? '<script>window.onload = function() { window.print(); };</script>' : ''}
</head>
<body>
  <div class="inv-container">
    <table class="header-table">
      <tr>
        <td>
          <div class="brand-title">NASVEN</div>
          <div class="brand-sub">NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED</div>
          <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
            CIN: U62011MP2026OPC087708 | PAN: AAMCN2157L | TAN: BPLN09084F<br>
            Corporate Office: Ward no. 2, Gindorhat, Suthaliya (Dist. Rajgarh), MP 465677 India<br>
            Email: info@navasanganakah.com | Web: https://nasven.com
          </div>
        </td>
        <td style="text-align: right; vertical-align: top;">
          <h2 style="margin: 0; color: #0f172a; font-size: 20px;">TAX INVOICE</h2>
          <div style="font-size: 14px; font-weight: 700; color: #0284c7; margin-top: 4px;">${invoice.invoice_number}</div>
          <div style="margin-top: 6px;">
            <span class="badge ${invoice.status === 'PAID' ? 'badge-paid' : invoice.status === 'PARTIALLY_PAID' ? 'badge-partial' : 'badge-issued'}">${invoice.status}</span>
          </div>
        </td>
      </tr>
    </table>

    <table style="width: 100%; margin-bottom: 20px;">
      <tr>
        <td style="width: 50%; vertical-align: top; padding-right: 15px;">
          <div class="meta-box">
            <strong style="color: #0f172a; font-size: 12px; text-transform: uppercase;">Billed To:</strong>
            <div style="font-size: 14px; font-weight: 700; margin-top: 4px;">${invoice.customer_name}</div>
            ${invoice.customer_gstin ? `<div>GSTIN: <strong>${invoice.customer_gstin}</strong></div>` : ''}
            ${invoice.billing_address ? `<div>${invoice.billing_address}</div>` : ''}
            ${invoice.customer_email ? `<div>Email: ${invoice.customer_email}</div>` : ''}
            ${invoice.customer_phone ? `<div>Phone: ${invoice.customer_phone}</div>` : ''}
          </div>
        </td>
        <td style="width: 50%; vertical-align: top; padding-left: 15px;">
          <div class="meta-box">
            <strong style="color: #0f172a; font-size: 12px; text-transform: uppercase;">Invoice Details:</strong>
            <table style="width: 100%; margin-top: 4px; font-size: 12px;">
              <tr><td>Invoice Date:</td><td style="text-align: right; font-weight: 600;">${new Date(invoice.created_at).toLocaleDateString('en-IN')}</td></tr>
              ${invoice.due_date ? `<tr><td>Due Date:</td><td style="text-align: right; font-weight: 600;">${new Date(invoice.due_date).toLocaleDateString('en-IN')}</td></tr>` : ''}
              ${invoice.payment_method ? `<tr><td>Payment Mode:</td><td style="text-align: right; font-weight: 600;">${invoice.payment_method}</td></tr>` : ''}
              ${invoice.paid_at ? `<tr><td>Paid On:</td><td style="text-align: right; font-weight: 600;">${new Date(invoice.paid_at).toLocaleDateString('en-IN')}</td></tr>` : ''}
            </table>
          </div>
        </td>
      </tr>
    </table>

    <table class="data-table">
      <thead>
        <tr>
          <th style="width: 30px; text-align: center;">#</th>
          <th>Item Description</th>
          <th style="width: 80px; text-align: center;">SAC / HSN</th>
          <th style="width: 50px; text-align: center;">Qty</th>
          <th style="width: 110px; text-align: right;">Rate (₹)</th>
          <th style="width: 120px; text-align: right;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>

    <table style="width: 100%; margin-top: 10px;">
      <tr>
        <td style="width: 55%; vertical-align: top; padding-right: 20px;">
          <div style="font-size: 11px; color: #475569; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 10px;">
            <strong>Bank Settlement Account:</strong><br>
            Bank Name: State Bank of India / Axis Bank<br>
            A/C Name: NAVASANGANAKAH MULTIVENTURES (OPC) PVT LTD<br>
            A/C Type: Current Account | IFSC: SBIN0001234<br>
            UPI ID: navasanganakah@upi
          </div>
        </td>
        <td style="width: 45%; vertical-align: top;">
          <table style="width: 100%; font-size: 13px;">
            <tr><td>Taxable Amount:</td><td style="text-align: right; font-weight: 600;">₹${subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
            <tr><td>CGST (9%):</td><td style="text-align: right;">₹${Number(cgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
            <tr><td>SGST (9%):</td><td style="text-align: right;">₹${Number(sgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
            <tr style="border-top: 2px solid #0f172a; font-size: 15px; font-weight: 800;">
              <td style="padding-top: 6px;">Total (INR):</td>
              <td style="padding-top: 6px; text-align: right; color: #0284c7;">₹${grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr><td>Amount Received:</td><td style="text-align: right; color: #15803d; font-weight: 600;">₹${paid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td></tr>
            <tr style="border-top: 1px dashed #cbd5e1; font-weight: 700;">
              <td>Balance Due:</td>
              <td style="text-align: right; color: ${balance > 0 ? '#b91c1c' : '#15803d'};">₹${balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div style="margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 16px; display: table; width: 100%;">
      <div style="display: table-cell; width: 60%; font-size: 11px; color: #64748b;">
        * This is an authentic computer-generated sovereign tax invoice.<br>
        * Certified by NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED.
      </div>
      <div style="display: table-cell; width: 40%; text-align: right; font-size: 11px;">
        <strong>For NAVASANGANAKAH MULTIVENTURES (OPC) PVT LTD</strong><br><br><br>
        <span>Authorized Signatory</span>
      </div>
    </div>
  </div>
</body>
</html>`;
  }
}

