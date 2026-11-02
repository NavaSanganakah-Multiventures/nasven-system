import type { Invoice, InvoiceLineItem } from './types';

export function toNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('en-IN');

export function formatINR(value: string | number | null | undefined): string {
  return inrFormatter.format(toNumber(value));
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

export function formatINRShort(value: string | number | null | undefined): string {
  const amount = toNumber(value);
  const sign = amount < 0 ? '-' : '';
  const absolute = Math.abs(amount);
  if (absolute >= 10_000_000) return `${sign}₹${(absolute / 10_000_000).toFixed(2)} Cr`;
  if (absolute >= 100_000) return `${sign}₹${(absolute / 100_000).toFixed(2)} L`;
  if (absolute >= 1_000) return `${sign}₹${(absolute / 1_000).toFixed(1)} K`;
  return `${sign}₹${absolute.toFixed(0)}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatMonth(value: Date): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(value);
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return `${Math.round(value * 100)}%`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitWords(value: number): string {
  if (value < 20) return ONES[value] ?? '';
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${TENS[tens]}${ones ? ` ${ONES[ones]}` : ''}`;
}

function indianWords(value: number): string {
  if (value < 100) return twoDigitWords(value);
  if (value < 1000) {
    const hundreds = Math.floor(value / 100);
    const rest = value % 100;
    return `${ONES[hundreds]} Hundred${rest ? ` ${twoDigitWords(rest)}` : ''}`;
  }
  const units = [
    { value: 10_000_000, label: 'Crore' },
    { value: 100_000, label: 'Lakh' },
    { value: 1_000, label: 'Thousand' },
  ];
  for (const unit of units) {
    if (value >= unit.value) {
      const lead = indianWords(Math.floor(value / unit.value));
      const rest = value % unit.value;
      return `${lead} ${unit.label}${rest ? ` ${indianWords(rest)}` : ''}`;
    }
  }
  return '';
}

export function amountInWords(value: string | number | null | undefined): string {
  const rounded = Math.round(toNumber(value) * 100);
  const rupees = Math.floor(rounded / 100);
  const paise = rounded % 100;
  const parts: string[] = [];
  if (rupees > 0) parts.push(`${indianWords(rupees)} Rupees`);
  if (paise > 0) parts.push(`${twoDigitWords(paise)} Paise`);
  return parts.length > 0 ? `${parts.join(' and ')} Only` : 'Zero Rupees Only';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function grandTotal(invoice: Pick<Invoice, 'total_amount' | 'tax_amount'>): number {
  return toNumber(invoice.total_amount) + toNumber(invoice.tax_amount);
}

export function daysSince(value: string): number {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 0;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.floor((today - start) / 86_400_000));
}

export function ageLabel(value: string): string {
  const days = daysSince(value);
  if (days === 0) return 'Today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

export function parseLineItems(lineItems: Invoice['line_items']): InvoiceLineItem[] {
  if (!lineItems) return [];
  let parsed: unknown = lineItems;
  if (typeof lineItems === 'string') {
    try {
      parsed = JSON.parse(lineItems) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];

  return parsed.map((entry) => {
    const record = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const qty = record.qty;
    return {
      description: String(record.description ?? record.item ?? ''),
      qty: qty === undefined || qty === null || qty === '' ? 1 : toNumber(qty as string | number),
      unitPrice: toNumber((record.unitPrice ?? record.rate) as string | number | undefined),
    };
  });
}

export function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

export function escapeCsvCell(value: string | number): string {
  const text = String(value);
  if (!/[",\n]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, rows: Array<Array<string | number>>): void {
  const body = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
