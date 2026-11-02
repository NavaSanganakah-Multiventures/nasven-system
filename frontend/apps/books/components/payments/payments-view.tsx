'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Download, Info, Landmark, Plus, ReceiptText, RefreshCw, Search, SearchX, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { SummaryTile } from '@/components/ui/summary-tile';
import { TableSkeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { PaymentsTable } from './payments-table';
import { SettlementTrend } from './settlement-trend';
import { useInvoices } from '@/lib/invoices-context';
import { computeMetrics } from '@/lib/analytics';
import { downloadCsv, formatDateTime, formatINR, formatNumber, grandTotal, toNumber } from '@/lib/format';
import { useToast } from '@/components/toast';

type PaymentSort = 'recent' | 'amount-desc' | 'amount-asc' | 'customer';

const sortOptions: Array<{ value: PaymentSort; label: string }> = [
  { value: 'recent', label: 'Newest invoice first' },
  { value: 'amount-desc', label: 'Settled value: high to low' },
  { value: 'amount-asc', label: 'Settled value: low to high' },
  { value: 'customer', label: 'Customer A–Z' },
];

export function PaymentsView() {
  const { invoices, loading, refreshing, error, lastUpdated, refresh } = useInvoices();
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<PaymentSort>('recent');

  const paid = useMemo(() => invoices.filter((invoice) => invoice.status === 'PAID'), [invoices]);
  const metrics = useMemo(() => computeMetrics(invoices), [invoices]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = paid.filter(
      (invoice) =>
        !needle ||
        invoice.invoice_number.toLowerCase().includes(needle) ||
        invoice.customer_name.toLowerCase().includes(needle)
    );
    return [...rows].sort((a, b) => {
      if (sort === 'customer') return a.customer_name.localeCompare(b.customer_name);
      if (sort === 'amount-desc') return grandTotal(b) - grandTotal(a);
      if (sort === 'amount-asc') return grandTotal(a) - grandTotal(b);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [paid, query, sort]);

  const settled = paid.reduce((sum, invoice) => sum + grandTotal(invoice), 0);
  const tax = paid.reduce((sum, invoice) => sum + toNumber(invoice.tax_amount), 0);
  const average = paid.length > 0 ? settled / paid.length : 0;
  const clients = new Set(paid.map((invoice) => invoice.customer_name.trim().toLowerCase())).size;

  function exportCsv() {
    if (filtered.length === 0) return;
    downloadCsv(`nasven-books-payments-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Invoice Number', 'Customer', 'Invoice Date', 'Status', 'Taxable Amount', 'GST Amount', 'Settled Total'],
      ...filtered.map((invoice) => [
        invoice.invoice_number,
        invoice.customer_name,
        invoice.created_at,
        invoice.status,
        toNumber(invoice.total_amount).toFixed(2),
        toNumber(invoice.tax_amount).toFixed(2),
        grandTotal(invoice).toFixed(2),
      ]),
    ]);
    toast({
      title: 'Settled receipts exported',
      description: `${filtered.length} live ${filtered.length === 1 ? 'record' : 'records'} written to CSV.`,
      tone: 'success',
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Settled receipts"
        title="Payments, reconciled to the ledger."
        description={
          lastUpdated
            ? `Invoices currently marked PAID in the Books API, last synced ${formatDateTime(lastUpdated)}.`
            : 'Invoices currently marked PAID in the Books API.'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void refresh()} loading={refreshing}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>
            <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
              <Plus className="h-4 w-4" />
              New invoice
            </Link>
          </>
        }
      />

      {error ? <ErrorState message={error} onRetry={() => void refresh()} /> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          icon={BadgeCheck}
          label="Settled value"
          value={formatINR(settled)}
          caption={`${formatNumber(paid.length)} paid invoices`}
          tone="paid"
        />
        <SummaryTile
          icon={ReceiptText}
          label="Average receipt"
          value={formatINR(average)}
          caption="Settled value per invoice"
        />
        <SummaryTile
          icon={Landmark}
          label="GST in settled value"
          value={formatINR(tax)}
          caption="18% GST component"
          tone="issued"
        />
        <SummaryTile
          icon={Users}
          label="Paying customers"
          value={formatNumber(clients)}
          caption={`${Math.round((settled / Math.max(1, metrics.billed)) * 100)}% of billed value`}
          tone="brass"
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="surface flex items-start gap-3 rounded-2xl p-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-issued/20 bg-issued/10 text-issued">
            <Info className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-200">How settlement is recorded</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              The Books API exposes <span className="font-mono text-[10px] text-slate-300">PAID</span> as
              the settlement signal. Payment timestamps are not part of the invoice model, so this page
              shows the original invoice date and never infers a receipt date. Taxable value, GST and
              grand total are the exact amounts stored on each record.
            </p>
          </div>
        </div>
        <SettlementTrend invoices={paid} />
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : invoices.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={ReceiptText}
            title="No invoices in the ledger yet"
            description="Payments are derived from invoices marked PAID. Create the first GST invoice to start the settlement record."
            action={
              <Link href="/invoices/new" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <Plus className="h-4 w-4" />
                Create first invoice
              </Link>
            }
          />
        </div>
      ) : paid.length === 0 ? (
        <div className="surface rounded-2xl">
          <EmptyState
            icon={BadgeCheck}
            title="No settled invoices yet"
            description="No invoice currently holds the PAID status. Once a payment is recorded against an invoice, it appears here automatically."
            action={
              <Link href="/invoices" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
                View invoice register
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="surface flex flex-col gap-3 rounded-2xl p-3 sm:flex-row sm:items-center">
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Search settled invoices</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search invoice or customer…"
                className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 pl-9 pr-3 text-xs text-slate-200 placeholder:text-slate-600 transition-colors focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10"
              />
            </label>
            <div className="flex items-center gap-2 sm:ml-auto">
              <span className="hidden text-[10px] uppercase tracking-[0.12em] text-slate-600 sm:inline">
                Sort
              </span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as PaymentSort)}
                className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-950/50 px-3 text-xs text-slate-300 focus:border-brass-400/40 focus:outline-none focus:ring-2 focus:ring-brass-400/10 sm:w-auto"
                aria-label="Sort payments"
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="surface rounded-2xl">
              <EmptyState
                icon={SearchX}
                title="No matching receipts"
                description="No settled invoice matches this search. Clear it to restore the full payment record."
                action={
                  <Button variant="secondary" size="md" onClick={() => setQuery('')}>
                    Clear search
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              <PaymentsTable invoices={filtered} />
              <p className="px-1 text-[10px] text-slate-600">
                Showing <span className="text-slate-400">{filtered.length}</span> paid{' '}
                {filtered.length === 1 ? 'invoice' : 'invoices'} · invoice dates shown, not payment dates
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
