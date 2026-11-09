import { STATUS_OPTIONS } from './constants';
import {
  daysSince,
  formatMonth,
  grandTotal,
  parseLineItems,
  toNumber,
} from './format';
import type { CustomerLedgerItem, Invoice, InvoiceStatus } from './types';

export interface InvoiceMetrics {
  billed: number;
  collected: number;
  outstanding: number;
  tax: number;
  draft: number;
  cancelled: number;
  billedCount: number;
  paidCount: number;
  outstandingCount: number;
  draftCount: number;
  cancelledCount: number;
  totalCount: number;
  collectionRate: number;
  averageInvoice: number;
}

export interface MonthlyPoint {
  key: string;
  label: string;
  year: number;
  month: number;
  billed: number;
  collected: number;
}

export interface AgingBucket {
  key: string;
  label: string;
  count: number;
  amount: number;
  invoices: Invoice[];
}

export interface CustomerSummary {
  key: string;
  name: string;
  contactId?: string | null;
  email?: string | null;
  phone?: string | null;
  gstin?: string | null;
  leadStatus?: string | null;
  invoiceCount: number;
  billed: number;
  paid: number;
  outstanding: number;
  draft: number;
  tax: number;
  averageInvoice: number;
  firstInvoiceAt: string;
  lastInvoiceAt: string;
}

export type InvoiceSort = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc' | 'customer';

export function isBilled(invoice: Invoice): boolean {
  return invoice.status === 'ISSUED' || invoice.status === 'PAID';
}

export function isOutstanding(invoice: Invoice): boolean {
  return invoice.status === 'ISSUED';
}

export function computeMetrics(invoices: Invoice[]): InvoiceMetrics {
  const active = invoices.filter(isBilled);
  const paid = invoices.filter((invoice) => invoice.status === 'PAID');
  const outstanding = invoices.filter(isOutstanding);
  const drafts = invoices.filter((invoice) => invoice.status === 'DRAFT');
  const cancelled = invoices.filter((invoice) => invoice.status === 'CANCELLED');

  const billed = active.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const collected = paid.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const outstandingAmount = outstanding.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const tax = active.reduce((sum, invoice) => sum + toNumber(invoice.tax_amount), 0);

  return {
    billed,
    collected,
    outstanding: outstandingAmount,
    tax,
    draft: drafts.reduce((sum, invoice) => sum + grandTotal(invoice), 0),
    cancelled: cancelled.reduce((sum, invoice) => sum + grandTotal(invoice), 0),
    billedCount: active.length,
    paidCount: paid.length,
    outstandingCount: outstanding.length,
    draftCount: drafts.length,
    cancelledCount: cancelled.length,
    totalCount: invoices.length,
    collectionRate: billed > 0 ? collected / billed : 0,
    averageInvoice: active.length > 0 ? billed / active.length : 0,
  };
}

export function buildMonthlySeries(invoices: Invoice[], months = 6): MonthlyPoint[] {
  const now = new Date();
  const buckets: MonthlyPoint[] = Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: formatMonth(date),
      year: date.getFullYear(),
      month: date.getMonth(),
      billed: 0,
      collected: 0,
    };
  });
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const invoice of invoices) {
    const created = new Date(invoice.created_at);
    if (Number.isNaN(created.getTime())) continue;
    const bucket = byKey.get(`${created.getFullYear()}-${created.getMonth()}`);
    if (!bucket) continue;
    if (isBilled(invoice)) bucket.billed += grandTotal(invoice);
    if (invoice.status === 'PAID') bucket.collected += grandTotal(invoice);
  }

  return buckets;
}

export function buildAgingBuckets(invoices: Invoice[]): AgingBucket[] {
  const buckets: AgingBucket[] = [
    { key: '0-15', label: '0–15 days', count: 0, amount: 0, invoices: [] },
    { key: '16-30', label: '16–30 days', count: 0, amount: 0, invoices: [] },
    { key: '31-60', label: '31–60 days', count: 0, amount: 0, invoices: [] },
    { key: '60+', label: '60+ days', count: 0, amount: 0, invoices: [] },
  ];

  for (const invoice of invoices.filter(isOutstanding)) {
    const age = daysSince(invoice.created_at);
    const bucket = age <= 15 ? buckets[0] : age <= 30 ? buckets[1] : age <= 60 ? buckets[2] : buckets[3];
    bucket.count += 1;
    bucket.amount += grandTotal(invoice);
    bucket.invoices.push(invoice);
  }

  return buckets;
}

export function buildCustomerSummaries(
  invoices: Invoice[],
  unified?: CustomerLedgerItem[]
): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  if (unified && Array.isArray(unified)) {
    for (const u of unified) {
      const name = u.customerName?.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      map.set(key, {
        key,
        name,
        contactId: u.id || null,
        email: u.customerEmail || null,
        phone: u.customerPhone || null,
        gstin: u.customerGstin || null,
        leadStatus: u.leadStatus || null,
        invoiceCount: u.invoicesCount || 0,
        billed: u.totalBilled || 0,
        paid: u.totalPaid || 0,
        outstanding: u.outstandingBalance || 0,
        draft: 0,
        tax: 0,
        averageInvoice: u.invoicesCount > 0 ? (u.totalBilled || 0) / u.invoicesCount : 0,
        firstInvoiceAt: new Date().toISOString(),
        lastInvoiceAt: new Date().toISOString(),
      });
    }
  }

  for (const invoice of invoices) {
    const name = invoice.customer_name.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const current = map.get(key) ?? {
      key,
      name,
      contactId: invoice.contact_id || null,
      email: invoice.customer_email || null,
      phone: invoice.customer_phone || null,
      gstin: invoice.customer_gstin || null,
      leadStatus: null,
      invoiceCount: 0,
      billed: 0,
      paid: 0,
      outstanding: 0,
      draft: 0,
      tax: 0,
      averageInvoice: 0,
      firstInvoiceAt: invoice.created_at,
      lastInvoiceAt: invoice.created_at,
    };
    if (!current.contactId && invoice.contact_id) current.contactId = invoice.contact_id;
    if (!current.email && invoice.customer_email) current.email = invoice.customer_email;
    if (!current.phone && invoice.customer_phone) current.phone = invoice.customer_phone;
    if (!current.gstin && invoice.customer_gstin) current.gstin = invoice.customer_gstin;

    current.invoiceCount += 1;
    if (isBilled(invoice)) {
      current.billed += grandTotal(invoice);
      current.tax += toNumber(invoice.tax_amount);
    }
    if (invoice.status === 'PAID') current.paid += grandTotal(invoice);
    if (isOutstanding(invoice)) current.outstanding += grandTotal(invoice);
    if (invoice.status === 'DRAFT') current.draft += grandTotal(invoice);
    if (new Date(invoice.created_at).getTime() > new Date(current.lastInvoiceAt).getTime()) {
      current.lastInvoiceAt = invoice.created_at;
    }
    if (new Date(invoice.created_at).getTime() < new Date(current.firstInvoiceAt).getTime()) {
      current.firstInvoiceAt = invoice.created_at;
    }
    map.set(key, current);
  }

  for (const customer of map.values()) {
    customer.averageInvoice = customer.invoiceCount > 0 ? customer.billed / customer.invoiceCount : 0;
  }

  return Array.from(map.values()).sort((a, b) => b.billed - a.billed || b.outstanding - a.outstanding);
}

export function statusBreakdown(invoices: Invoice[]) {
  return STATUS_OPTIONS.map((status) => {
    const rows = invoices.filter((invoice) => invoice.status === status);
    return {
      status,
      count: rows.length,
      amount: rows.reduce((sum, invoice) => sum + grandTotal(invoice), 0),
    };
  });
}

export function filterAndSortInvoices(
  invoices: Invoice[],
  query: string,
  status: InvoiceStatus | 'ALL',
  sort: InvoiceSort,
  sourceModule?: string
): Invoice[] {
  const needle = query.trim().toLowerCase();
  const sourceNeedle = sourceModule && sourceModule !== 'ALL' ? sourceModule.toLowerCase() : null;
  const filtered = invoices.filter((invoice) => {
    if (status !== 'ALL' && invoice.status !== status) return false;
    if (sourceNeedle && (invoice.source_module || 'MANUAL').toLowerCase() !== sourceNeedle) return false;
    if (!needle) return true;
    return (
      invoice.invoice_number.toLowerCase().includes(needle) ||
      invoice.customer_name.toLowerCase().includes(needle) ||
      (invoice.source_module && invoice.source_module.toLowerCase().includes(needle))
    );
  });

  return filtered.sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'amount-desc':
        return grandTotal(b) - grandTotal(a);
      case 'amount-asc':
        return grandTotal(a) - grandTotal(b);
      case 'customer':
        return a.customer_name.localeCompare(b.customer_name);
      case 'newest':
      default:
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  });
}

export function receivablesByAge(invoices: Invoice[]): Invoice[] {
  return invoices
    .filter(isOutstanding)
    .sort((a, b) => daysSince(b.created_at) - daysSince(a.created_at));
}

export function lineItemSubtotal(invoice: Invoice): number {
  return parseLineItems(invoice.line_items).reduce(
    (sum, item) => sum + toNumber(item.qty) * toNumber(item.unitPrice),
    0
  );
}
