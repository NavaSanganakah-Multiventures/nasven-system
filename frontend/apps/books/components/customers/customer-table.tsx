'use client';

import { ArrowUpRight } from 'lucide-react';
import type { CustomerSummary } from '@/lib/analytics';
import { formatDate, formatINR, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

export function CustomerTable({
  customers,
  selectedKey,
  onSelect,
}: {
  customers: CustomerSummary[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[9px] uppercase tracking-[0.16em] text-slate-600">
              <th className="px-4 py-2.5 font-medium">Customer</th>
              <th className="px-3 py-2.5 text-right font-medium">Invoices</th>
              <th className="px-3 py-2.5 text-right font-medium">Billed</th>
              <th className="px-3 py-2.5 text-right font-medium">Open</th>
              <th className="px-3 py-2.5 font-medium">Last invoice</th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {customers.map((customer) => {
              const active = customer.key === selectedKey;
              return (
                <tr
                  key={customer.key}
                  className={cn(
                    'border-b border-white/[0.04] transition-colors last:border-0',
                    active ? 'bg-brass-400/[0.055]' : 'hover:bg-white/[0.025]'
                  )}
                >
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onSelect(customer.key)}
                      className="flex w-full items-center gap-2.5 text-left"
                    >
                      <span
                        className={cn(
                          'grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[9px] font-semibold',
                          active
                            ? 'border-brass-400/30 bg-brass-400/10 text-brass-200'
                            : 'border-white/[0.08] bg-white/[0.03] text-slate-400'
                        )}
                      >
                        {initials(customer.name)}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            'block max-w-[230px] truncate text-xs',
                            active ? 'font-medium text-slate-100' : 'text-slate-300'
                          )}
                        >
                          {customer.name}
                        </span>
                        {customer.outstanding > 0 ? (
                          <span className="mt-0.5 block text-[9px] text-due/80">
                            {formatINR(customer.outstanding)} outstanding
                          </span>
                        ) : (
                          <span className="mt-0.5 block text-[9px] text-slate-700">
                            {customer.paid > 0 ? 'Fully settled' : 'No settled value'}
                          </span>
                        )}
                      </span>
                    </button>
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-[11px] text-slate-500">
                    {customer.invoiceCount}
                  </td>
                  <td className="tabular px-3 py-2.5 text-right text-[11px] font-medium text-slate-300">
                    {formatINR(customer.billed)}
                  </td>
                  <td
                    className={cn(
                      'tabular px-3 py-2.5 text-right text-[11px] font-medium',
                      customer.outstanding > 0 ? 'text-due' : 'text-slate-600'
                    )}
                  >
                    {formatINR(customer.outstanding)}
                  </td>
                  <td className="px-3 py-2.5 text-[10px] text-slate-500">
                    {formatDate(customer.lastInvoiceAt)}
                  </td>
                  <td className="px-3 py-2.5">
                    <ArrowUpRight
                      className={cn(
                        'h-3.5 w-3.5',
                        active ? 'text-brass-300' : 'text-slate-700'
                      )}
                    />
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
