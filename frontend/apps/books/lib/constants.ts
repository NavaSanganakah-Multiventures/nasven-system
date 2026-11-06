import type { InvoiceStatus } from './types';

export const BRAND = 'NASVEN';
export const MODULE_NAME = 'Books';
export const LEGAL_NAME = 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED';
export const CIN = 'U62011MP2026OPC087708';
export const REGISTERED_OFFICE =
  'C/O Dheerendra Tripathi, Ward No. 02, Gindorhaat, Biaora, Rajgarh - 465677, MP, India';
export const GST_RATE = 0.18;
export const SUPPORT_EMAIL = 'info@navasanganakah.com';

export const STATUS_META: Record<
  InvoiceStatus,
  {
    label: string;
    description: string;
    badge: string;
    dot: string;
    stamp: string;
  }
> = {
  DRAFT: {
    label: 'Draft',
    description: 'Prepared internally, not yet issued to the customer.',
    badge: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
    dot: 'bg-slate-400',
    stamp: 'border-slate-400/50 text-slate-500',
  },
  ISSUED: {
    label: 'Issued',
    description: 'Sent to the customer and awaiting settlement.',
    badge: 'border-issued/25 bg-issued/10 text-issued',
    dot: 'bg-issued',
    stamp: 'border-sky-600/50 text-sky-700',
  },
  PARTIALLY_PAID: {
    label: 'Partially Paid',
    description: 'Part payment received; awaiting remaining balance.',
    badge: 'border-amber-400/25 bg-amber-400/10 text-amber-400',
    dot: 'bg-amber-400',
    stamp: 'border-amber-600/50 text-amber-700',
  },
  PAID: {
    label: 'Paid',
    description: 'Settlement received in full.',
    badge: 'border-paid/25 bg-paid/10 text-paid',
    dot: 'bg-paid',
    stamp: 'border-emerald-600/50 text-emerald-700',
  },
  CANCELLED: {
    label: 'Cancelled',
    description: 'Retained in the ledger for audit integrity.',
    badge: 'border-danger/25 bg-danger/10 text-danger',
    dot: 'bg-danger',
    stamp: 'border-rose-600/50 text-rose-700',
  },
};

export const STATUS_OPTIONS: InvoiceStatus[] = ['DRAFT', 'ISSUED', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'];

export function statusMeta(status: string) {
  return STATUS_META[(status as InvoiceStatus) in STATUS_META ? (status as InvoiceStatus) : 'DRAFT'];
}
