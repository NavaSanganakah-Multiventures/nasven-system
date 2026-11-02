import {
  buildCustomerSummaries,
  buildMonthlySeries,
  isBilled,
  isOutstanding,
  type CustomerSummary,
  type InvoiceMetrics,
  type MonthlyPoint,
} from './analytics';
import { daysSince, formatMonth, grandTotal, toNumber } from './format';
import type { Invoice } from './types';

export type PeriodKey = '6m' | '12m' | 'ytd' | 'all';

export const PERIOD_OPTIONS: Array<{ value: PeriodKey; label: string; caption: string }> = [
  { value: '6m', label: '6M', caption: 'Last six months' },
  { value: '12m', label: '12M', caption: 'Last twelve months' },
  { value: 'ytd', label: 'YTD', caption: 'Year to date' },
  { value: 'all', label: 'All', caption: 'Entire ledger' },
];

export function periodStart(period: PeriodKey, now = new Date()): Date | null {
  if (period === 'all') return null;
  if (period === 'ytd') return new Date(now.getFullYear(), 0, 1);
  const months = period === '6m' ? 6 : 12;
  return new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
}

export function filterByPeriod(invoices: Invoice[], period: PeriodKey, now = new Date()): Invoice[] {
  const start = periodStart(period, now);
  if (!start) return invoices;
  return invoices.filter((invoice) => {
    const created = new Date(invoice.created_at);
    return !Number.isNaN(created.getTime()) && created.getTime() >= start.getTime();
  });
}

function monthSpan(start: Date, end: Date): number {
  return Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1);
}

export function periodMonthCount(
  invoices: Invoice[],
  period: PeriodKey,
  now = new Date()
): number {
  if (period === '6m') return 6;
  if (period === '12m') return 12;
  if (period === 'ytd') return now.getMonth() + 1;
  if (invoices.length === 0) return 6;

  const dates = invoices
    .map((invoice) => new Date(invoice.created_at))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());
  if (dates.length === 0) return 6;
  return Math.min(24, monthSpan(dates[0], now));
}

export function buildPeriodSeries(
  invoices: Invoice[],
  period: PeriodKey,
  now = new Date()
): MonthlyPoint[] {
  return buildMonthlySeries(invoices, periodMonthCount(invoices, period, now));
}

export interface GstRow {
  key: string;
  label: string;
  year: number;
  taxable: number;
  tax: number;
  gross: number;
  count: number;
}

function monthBuckets(months: number, now = new Date()): GstRow[] {
  return Array.from({ length: months }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - index), 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: `${formatMonth(date)} ${String(date.getFullYear()).slice(-2)}`,
      year: date.getFullYear(),
      taxable: 0,
      tax: 0,
      gross: 0,
      count: 0,
    };
  });
}

export function buildGstRows(invoices: Invoice[], months: number, now = new Date()): GstRow[] {
  const rows = monthBuckets(months, now);
  const byKey = new Map(rows.map((row) => [row.key, row]));
  for (const invoice of invoices.filter(isBilled)) {
    const created = new Date(invoice.created_at);
    if (Number.isNaN(created.getTime())) continue;
    const row = byKey.get(`${created.getFullYear()}-${created.getMonth()}`);
    if (!row) continue;
    row.taxable += toNumber(invoice.total_amount);
    row.tax += toNumber(invoice.tax_amount);
    row.gross += grandTotal(invoice);
    row.count += 1;
  }
  return rows;
}

export function sumGstRows(rows: GstRow[]) {
  return rows.reduce(
    (total, row) => ({
      taxable: total.taxable + row.taxable,
      tax: total.tax + row.tax,
      gross: total.gross + row.gross,
      count: total.count + row.count,
    }),
    { taxable: 0, tax: 0, gross: 0, count: 0 }
  );
}

export type AttentionTone = 'danger' | 'warning' | 'info' | 'neutral';

export interface AttentionItem {
  key: string;
  label: string;
  description: string;
  value: string;
  href: string;
  tone: AttentionTone;
}

export function buildAttentionItems(invoices: Invoice[]): AttentionItem[] {
  const open = invoices.filter(isOutstanding);
  const overdue = open.filter((invoice) => daysSince(invoice.created_at) > 30);
  const drafts = invoices.filter((invoice) => invoice.status === 'DRAFT');
  const recentOpen = open.filter((invoice) => daysSince(invoice.created_at) <= 30);
  const items: AttentionItem[] = [];

  if (overdue.length > 0) {
    items.push({
      key: 'overdue',
      label: 'Overdue receivables',
      description: `${overdue.length} ${overdue.length === 1 ? 'invoice is' : 'invoices are'} older than 30 days.`,
      value: formatINRCompact(overdue.reduce((sum, invoice) => sum + grandTotal(invoice), 0)),
      href: '/receivables',
      tone: 'danger',
    });
  }
  if (drafts.length > 0) {
    items.push({
      key: 'drafts',
      label: 'Drafts awaiting issue',
      description: `${drafts.length} ${drafts.length === 1 ? 'record is' : 'records are'} not yet part of billed revenue.`,
      value: formatINRCompact(drafts.reduce((sum, invoice) => sum + grandTotal(invoice), 0)),
      href: '/invoices?status=DRAFT',
      tone: 'warning',
    });
  }
  if (recentOpen.length > 0) {
    items.push({
      key: 'open',
      label: 'Current open balances',
      description: `${recentOpen.length} ${recentOpen.length === 1 ? 'invoice is' : 'invoices are'} within the 30-day window.`,
      value: formatINRCompact(recentOpen.reduce((sum, invoice) => sum + grandTotal(invoice), 0)),
      href: '/invoices?status=ISSUED',
      tone: 'info',
    });
  }
  return items;
}

function formatINRCompact(value: number): string {
  if (value >= 10_000_000) return `₹${(value / 10_000_000).toFixed(2)} Cr`;
  if (value >= 100_000) return `₹${(value / 100_000).toFixed(2)} L`;
  if (value >= 1_000) return `₹${(value / 1_000).toFixed(1)} K`;
  return `₹${value.toFixed(0)}`;
}

export interface ReportSummary {
  metrics: InvoiceMetrics;
  customers: CustomerSummary[];
  gstRows: GstRow[];
  gstTotals: ReturnType<typeof sumGstRows>;
  series: MonthlyPoint[];
}

export {
  buildCustomerSummaries,
  buildMonthlySeries,
  isBilled,
  isOutstanding,
  type CustomerSummary,
  type MonthlyPoint,
};
