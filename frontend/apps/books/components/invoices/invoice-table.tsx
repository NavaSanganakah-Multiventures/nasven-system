'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';
import { SourceBadge } from '@/components/ui/source-badge';
import type { Invoice } from '@/lib/types';
import type { TableDensity } from './invoice-filters';
import {
  formatDate,
  formatINR,
  grandTotal,
  initials,
  parseLineItems,
  toNumber,
} from '@/lib/format';
import { cn } from '@/lib/utils';

export function InvoiceTable({
  invoices,
  density = 'comfortable',
}: {
  invoices: Invoice[];
  density?: TableDensity;
}) {
  const router = useRouter();
  const compact = density === 'compact';
  const pad = compact ? 'py-2' : 'py-3';
  const avatar = compact ? 'h-6 w-6 text-[8px]' : 'h-7 w-7 text-[9px]';

  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left">
          <thead>
            <tr
              className={cn(
                'border-b border-white/[0.06] bg-white/[0.015] text-[9px] uppercase tracking-[0.15em] text-slate-600',
                compact ? '[&>th]:py-2' : '[&>th]:py-2.5'
              )}
            >
              <th className="px-4 font-medium">Invoice</th>
              <th className="px-3 font-medium">Customer</th>
              <th className="px-3 font-medium">Date</th>
              <th className="px-3 font-medium">Status</th>
              <th className="px-3 font-medium">Source</th>
              <th className="px-3 text-right font-medium">Items</th>
              <th className="px-3 text-right font-medium">Taxable</th>
              <th className="px-3 text-right font-medium">GST</th>
              <th className="px-3 text-right font-medium">Grand total</th>
              <th className="w-10 px-3" />
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => {
              const itemCount = parseLineItems(invoice.line_items).length;
              return (
                <tr
                  key={invoice.id}
                  onClick={() => router.push(`/invoices/${invoice.id}`)}
                  className="group cursor-pointer border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
                >
                  <td className={cn('px-4', pad)}>
                    <Link
                      href={`/invoices/${invoice.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className="tabular font-mono text-[11px] text-brass-200/90 transition-colors hover:text-brass-100"
                    >
                      {invoice.invoice_number}
                    </Link>
                    {invoice.is_deleted ? (
                      <span className="mt-0.5 block text-[8px] uppercase tracking-[0.1em] text-danger/70">
                        Soft-deleted
                      </span>
                    ) : null}
                  </td>
                  <td className={cn('px-3', pad)}>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'grid shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] font-semibold text-slate-400',
                          avatar
                        )}
                      >
                        {initials(invoice.customer_name)}
                      </span>
                      <div className="max-w-[200px]">
                        <span className="block truncate text-[11px] text-slate-300">
                          {invoice.customer_name}
                        </span>
                        {invoice.customer_gstin ? (
                          <span className="block font-mono text-[9px] text-slate-500">
                            GST: {invoice.customer_gstin}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className={cn('px-3 text-[10px] text-slate-500', pad)}>
                    {formatDate(invoice.created_at)}
                  </td>
                  <td className={cn('px-3', pad)}>
                    <StatusBadge
                      status={invoice.status}
                      className={compact ? 'px-2 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[9px]'}
                    />
                  </td>
                  <td className={cn('px-3', pad)}>
                    <SourceBadge
                      source={invoice.source_module}
                      className={compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-0.5 text-[9px]'}
                    />
                  </td>
                  <td className={cn('tabular px-3 text-right text-[10px] text-slate-600', pad)}>
                    {itemCount > 0 ? itemCount : '—'}
                  </td>
                  <td className={cn('tabular px-3 text-right text-[10px] text-slate-400', pad)}>
                    {formatINR(toNumber(invoice.total_amount))}
                  </td>
                  <td className={cn('tabular px-3 text-right text-[10px] text-slate-500', pad)}>
                    {formatINR(toNumber(invoice.tax_amount))}
                  </td>
                  <td
                    className={cn(
                      'tabular px-3 text-right text-[11px] font-medium text-slate-200',
                      pad
                    )}
                  >
                    {formatINR(grandTotal(invoice))}
                  </td>
                  <td className="px-3 text-right">
                    <ArrowUpRight className="ml-auto h-3.5 w-3.5 text-slate-700 transition-colors group-hover:text-brass-300" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
