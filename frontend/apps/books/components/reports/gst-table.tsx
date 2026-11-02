import { Landmark } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import type { GstRow } from '@/lib/reporting';
import { sumGstRows } from '@/lib/reporting';
import { formatINR, formatNumber } from '@/lib/format';

export function GstTable({ rows, periodLabel }: { rows: GstRow[]; periodLabel: string }) {
  const totals = sumGstRows(rows);

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="p-4 pb-3 sm:p-5 sm:pb-3">
        <CardHeader
          title="GST summary"
          description={`Taxable value and GST recorded across the ${periodLabel.toLowerCase()} window.`}
          action={
            <span className="inline-flex items-center gap-1.5 rounded-full border border-issued/20 bg-issued/10 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-issued">
              <Landmark className="h-2.5 w-2.5" /> 18%
            </span>
          }
        />
      </div>

      <div className="max-h-[420px] overflow-auto scrollbar-thin">
        <table className="w-full min-w-[520px] text-left">
          <thead className="sticky top-0 bg-ink-850/95 backdrop-blur">
            <tr className="border-y border-white/[0.06] text-[9px] uppercase tracking-[0.14em] text-slate-600">
              <th className="px-4 py-2 font-medium sm:px-5">Period</th>
              <th className="px-3 py-2 text-right font-medium">Invoices</th>
              <th className="px-3 py-2 text-right font-medium">Taxable</th>
              <th className="px-3 py-2 text-right font-medium">GST</th>
              <th className="px-4 py-2 text-right font-medium sm:px-5">Gross</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key}
                className="border-b border-white/[0.04] text-[11px] last:border-0 hover:bg-white/[0.02]"
              >
                <td className="px-4 py-2 text-slate-300 sm:px-5">{row.label}</td>
                <td className="tabular px-3 py-2 text-right text-slate-600">{formatNumber(row.count)}</td>
                <td className="tabular px-3 py-2 text-right text-slate-400">{formatINR(row.taxable)}</td>
                <td className="tabular px-3 py-2 text-right text-issued">{formatINR(row.tax)}</td>
                <td className="tabular px-4 py-2 text-right font-medium text-slate-200 sm:px-5">
                  {formatINR(row.gross)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-white/[0.07] bg-white/[0.015] px-4 py-3 sm:px-5">
        <div>
          <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">Taxable</p>
          <p className="tabular mt-0.5 truncate text-[11px] font-medium text-slate-300">
            {formatINR(totals.taxable)}
          </p>
        </div>
        <div>
          <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">GST accrued</p>
          <p className="tabular mt-0.5 truncate text-[11px] font-medium text-issued">
            {formatINR(totals.tax)}
          </p>
        </div>
        <div>
          <p className="text-[8px] uppercase tracking-[0.12em] text-slate-700">Gross</p>
          <p className="tabular mt-0.5 truncate text-[11px] font-semibold text-brass-200">
            {formatINR(totals.gross)}
          </p>
        </div>
      </div>
    </Card>
  );
}
