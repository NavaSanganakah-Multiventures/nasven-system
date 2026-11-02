'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Invoice } from '@/lib/types';
import { formatDate, formatINR, grandTotal, initials, toNumber } from '@/lib/format';

export function InvoiceTable({ invoices }: { invoices: Invoice[] }) {
  const router = useRouter();

  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left">
          <thead>
            <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[10px] uppercase tracking-[0.16em] text-slate-600">
              <th className="px-5 py-3 font-medium">Invoice</th>
              <th className="px-3 py-3 font-medium">Customer</th>
              <th className="px-3 py-3 font-medium">Date</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="px-3 py-3 text-right font-medium">Taxable</th>
              <th className="px-3 py-3 text-right font-medium">GST</th>
              <th className="px-3 py-3 text-right font-medium">Grand total</th>
              <th className="w-12 px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr
                key={invoice.id}
                onClick={() => router.push(`/invoices/${invoice.id}`)}
                className="group cursor-pointer border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
              >
                <td className="px-5 py-3.5">
                  <Link
                    href={`/invoices/${invoice.id}`}
                    onClick={(event) => event.stopPropagation()}
                    className="tabular font-mono text-xs text-brass-200/90 transition-colors hover:text-brass-100"
                  >
                    {invoice.invoice_number}
                  </Link>
                </td>
                <td className="px-3 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[9px] font-semibold text-slate-400">
                      {initials(invoice.customer_name)}
                    </span>
                    <span className="max-w-[220px] truncate text-xs text-slate-300">
                      {invoice.customer_name}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-3.5 text-[11px] text-slate-500">{formatDate(invoice.created_at)}</td>
                <td className="px-3 py-3.5">
                  <StatusBadge status={invoice.status} />
                </td>
                <td className="tabular px-3 py-3.5 text-right text-[11px] text-slate-400">
                  {formatINR(toNumber(invoice.total_amount))}
                </td>
                <td className="tabular px-3 py-3.5 text-right text-[11px] text-slate-500">
                  {formatINR(toNumber(invoice.tax_amount))}
                </td>
                <td className="tabular px-3 py-3.5 text-right text-xs font-medium text-slate-200">
                  {formatINR(grandTotal(invoice))}
                </td>
                <td className="px-3 py-3.5">
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-700 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brass-300" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
