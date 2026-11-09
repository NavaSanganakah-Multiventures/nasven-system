'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CalendarClock,
  CheckCircle,
  Landmark,
  Printer,
  ShieldCheck,
  Trash2,
  Send,
  Phone,
  MessageSquare,
} from 'lucide-react';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { SourceBadge } from '@/components/ui/source-badge';
import { useToast } from '@/components/toast';
import { booksApi } from '@/lib/api';
import type { Invoice, InvoiceStatus } from '@/lib/types';
import {
  ageLabel,
  formatDateTime,
  formatINR,
  grandTotal,
  shortId,
  toNumber,
} from '@/lib/format';

export function InvoiceRecordPanel({
  invoice,
  onDelete,
  onStatusChange,
}: {
  invoice: Invoice;
  onDelete: () => void;
  onStatusChange?: (status: InvoiceStatus) => void;
}) {
  const { toast } = useToast();
  const [telephonyLoading, setTelephonyLoading] = useState<'call' | 'sms' | null>(null);

  async function handleBridgeCall() {
    setTelephonyLoading('call');
    try {
      const res = await booksApi.callCustomer(invoice.id);
      toast({
        title: 'Bridge Call initiated',
        description: res.message || 'Connecting counselor with customer via Plivo.',
        tone: 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Call initiation failed',
        description: err.message || 'Unable to connect Plivo bridge call.',
        tone: 'error',
      });
    } finally {
      setTelephonyLoading(null);
    }
  }

  async function handleSendReminderSms() {
    setTelephonyLoading('sms');
    try {
      const res = await booksApi.sendPaymentReminderSms(invoice.id);
      toast({
        title: 'Payment reminder SMS dispatched',
        description: res.message || 'SMS sent successfully via Plivo.',
        tone: 'success',
      });
    } catch (err: any) {
      toast({
        title: 'SMS dispatch failed',
        description: err.message || 'Unable to send reminder SMS.',
        tone: 'error',
      });
    } finally {
      setTelephonyLoading(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <CardHeader
          title="Record metadata"
          description="Values exactly as returned by the live Books API."
          action={
            <div className="flex items-center gap-1.5">
              <StatusBadge status={invoice.status} />
              <SourceBadge source={invoice.source_module} />
            </div>
          }
        />
        <dl className="mt-5 space-y-2.5 text-[11px]">
          <MetaRow label="Invoice number" value={invoice.invoice_number} mono />
          <MetaRow label="Customer" value={invoice.customer_name} />
          {invoice.contact_id ? (
            <MetaRow label="CRM Contact" value={shortId(invoice.contact_id)} mono />
          ) : null}
          {invoice.customer_email ? <MetaRow label="Email" value={invoice.customer_email} /> : null}
          {invoice.customer_phone ? <MetaRow label="Phone" value={invoice.customer_phone} /> : null}
          {invoice.customer_gstin ? <MetaRow label="GSTIN" value={invoice.customer_gstin} mono /> : null}
          {invoice.source_ref_id ? (
            <MetaRow label="Source Ref" value={shortId(invoice.source_ref_id)} mono />
          ) : null}
          <MetaRow label="Recorded" value={formatDateTime(invoice.created_at)} />
          <MetaRow label="Age" value={ageLabel(invoice.created_at)} />
          <MetaRow label="Taxable value" value={formatINR(toNumber(invoice.total_amount))} />
          <MetaRow label="GST · 18%" value={formatINR(toNumber(invoice.tax_amount))} />
          <MetaRow label="Grand total" value={formatINR(grandTotal(invoice))} strong />
          {invoice.payment_method ? (
            <MetaRow label="Payment method" value={invoice.payment_method} />
          ) : null}
          <MetaRow label="Deletion state" value={invoice.is_deleted ? 'Soft-deleted' : 'Active'} />
        </dl>
        <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-4 text-[10px] text-slate-600">
          <p className="flex items-center justify-between gap-3">
            <span>Record ID</span>
            <span className="font-mono text-slate-400" title={invoice.id}>
              {shortId(invoice.id)}
            </span>
          </p>
          <p className="flex items-center justify-between gap-3">
            <span>Organization</span>
            <span className="font-mono text-slate-400" title={invoice.org_id}>
              {shortId(invoice.org_id)}
            </span>
          </p>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <Landmark className="h-3.5 w-3.5 text-brass-400/70" />
          Ledger controls
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-600">
          Print or save this document as a PDF for delivery. GST and totals are computed by the
          server at the time the invoice is recorded.
        </p>
        <div className="mt-4 space-y-2">
          {onStatusChange && !invoice.is_deleted && invoice.status !== 'PAID' ? (
            <Button
              variant="secondary"
              size="md"
              className="w-full text-emerald-400 hover:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
              onClick={() => onStatusChange('PAID')}
            >
              <CheckCircle className="h-4 w-4" />
              Mark as Paid
            </Button>
          ) : null}

          {onStatusChange && !invoice.is_deleted && invoice.status === 'DRAFT' ? (
            <Button
              variant="secondary"
              size="md"
              className="w-full text-brass-400 hover:text-brass-300 border-brass-500/30"
              onClick={() => onStatusChange('ISSUED')}
            >
              <Send className="h-4 w-4" />
              Issue Invoice
            </Button>
          ) : null}

          <Button variant="secondary" size="md" className="w-full" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print / save as PDF
          </Button>
          <Link
            href="/receivables"
            className={buttonStyles({ variant: 'ghost', size: 'md', className: 'w-full' })}
          >
            <CalendarClock className="h-4 w-4" />
            View receivables ledger
          </Link>
          {!invoice.is_deleted ? (
            <Button
              variant="ghost"
              size="md"
              className="w-full text-danger/80 hover:text-danger"
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" />
              Soft-delete record
            </Button>
          ) : null}
        </div>
      </Card>

      {invoice.customer_phone && !invoice.is_deleted ? (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-400">
              <Phone className="h-3.5 w-3.5" />
              Telephony & Recovery (Plivo)
            </div>
            {invoice.contact_id ? (
              <span className="rounded bg-sky-950/60 px-1.5 py-0.5 text-[9px] font-mono text-sky-400 border border-sky-800/40">
                CRM Linked
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            Recover outstanding balance directly via Plivo two-legged voice bridge or 1-click SMS payment reminder.
          </p>
          <div className="mt-3.5 space-y-2">
            <Button
              variant="secondary"
              size="md"
              className="w-full text-sky-400 hover:text-sky-300 border-sky-500/30 hover:bg-sky-500/10"
              loading={telephonyLoading === 'call'}
              disabled={telephonyLoading !== null}
              onClick={handleBridgeCall}
            >
              <Phone className="h-3.5 w-3.5 mr-1" />
              Bridge Call ({invoice.customer_phone})
            </Button>
            <Button
              variant="secondary"
              size="md"
              className="w-full text-emerald-400 hover:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/10"
              loading={telephonyLoading === 'sms'}
              disabled={telephonyLoading !== null}
              onClick={handleSendReminderSms}
            >
              <MessageSquare className="h-3.5 w-3.5 mr-1" />
              Send Reminder SMS
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="p-5">
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-brass-400/70" />
          Audit trail
        </div>
        <ol className="mt-4 space-y-3 text-[11px] text-slate-400">
          <li className="flex items-start gap-2.5">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brass-400/70" />
            <div>
              <p className="text-slate-300">Invoice recorded</p>
              <p className="text-[10px] text-slate-600">{formatDateTime(invoice.created_at)}</p>
            </div>
          </li>
          {invoice.is_deleted && invoice.deleted_at ? (
            <li className="flex items-start gap-2.5">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-danger/80" />
              <div>
                <p className="text-danger/90">Soft-deleted</p>
                <p className="text-[10px] text-slate-600">{formatDateTime(invoice.deleted_at)}</p>
              </div>
            </li>
          ) : (
            <li className="flex items-start gap-2.5">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-700" />
              <div>
                <p className="text-slate-500">Record active in ledger</p>
                <p className="text-[10px] text-slate-600">Preserved under ON DELETE RESTRICT</p>
              </div>
            </li>
          )}
        </ol>
      </Card>
    </div>
  );
}

function MetaRow({
  label,
  value,
  mono = false,
  strong = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd
        className={[
          'min-w-0 truncate text-right',
          mono ? 'font-mono text-[10px]' : '',
          strong ? 'font-semibold text-brass-200' : 'text-slate-300',
        ].join(' ')}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}
