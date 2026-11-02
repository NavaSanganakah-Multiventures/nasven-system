'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';
import type { Invoice } from '@/lib/types';
import { formatDate, formatINR, grandTotal, initials, toNumber } from '@/lib/format';

export function PaymentsTable({ invoices }: { invoices: Invoice[] }) {
  const router = useRouter();

  return (
    <div className="surface overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-left">
          <thead>
            <tr className="border-b border-white/[0.06] bg-white/[0.015] text-[9px] uppercase tracking-[0.16em] text-slate-600">
              <th className="px-4 py-2.5 font-medium">Invoice</th>
              <th className="px-3 py-2.5 font-medium">Customer</th>
              <th className="px-3 py-2.5 font-medium">Invoice date</th>
              <th className="px-3 py-2.5 text-right font-medium">Taxable</th>
              <th className="px-3 py-2.5 text-right font-medium">GST</th>
              <th className="px-3 py-2.5 text-right font-medium">Settled</th>
              <th className="w-10 px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr
                key={invoice.id}
                onClick={() => router.push(`/invoices/${invoice.id}`)}
                className="group cursor-pointer border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.025]"
              >
                <td className="px-4 py-2.5">
                  <Link
                    href={`/invoices/${invoice.id}`}
                    onClick={(event) => event.stopPropagation()}
                    className="tabular font-mono text-[11px] text-brass-200/90 transition-colors hover:text-brass-100"
                  >
                    {invoice.invoice_number}
                  </Link>
                  <span className="mt-1 block">
                    <StatusBadge status={invoice.status} className="px-1.5 py-0.5 text-[8px]" />
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-[8px] font-semibold text-slate-400">
                      {initials(invoice.customer_name)}
                    </span>
                    <span className="max-w-[210px] truncate text-[11px] text-slate-300">
                      {invoice.customer_name}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-[10px] text-slate-500">
                  {formatDate(invoice.created_at)}
                </td>
                <td className="tabular px-3 py-2.5 text-right text-[10px] text-slate-400">
                  {formatINR(toNumber(invoice.total_amount))}
                </td>
                <td className="tabular px-3 py-2.5 text-right text-[10px] text-slate-500">
                  {formatINR(toNumber(invoice.tax_amount))}
                </td>
                <td className="tabular px-3 py-2.5 text-right text-[11px] font-medium text-paid">
                  {formatINR(grandTotal(invoice))}
                </td>
                <td className="px-3 py-2.5">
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
