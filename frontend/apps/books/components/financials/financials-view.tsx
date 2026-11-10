'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Scale } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { BalanceSheet, ProfitAndLoss, TrialBalance } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/format';

type Tab = 'trial' | 'pl' | 'bs';

const TABS: Array<{ id: Tab; label: string; caption: string }> = [
  { id: 'trial', label: 'Trial balance', caption: 'Debit vs credit, per head' },
  { id: 'pl', label: 'Profit and loss', caption: 'Income minus expenses' },
  { id: 'bs', label: 'Balance sheet', caption: 'Assets vs liabilities' },
];

function monthStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export function FinancialsView() {
  const [tab, setTab] = useState<Tab>('trial');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trial, setTrial] = useState<TrialBalance | null>(null);
  const [pnl, setPnl] = useState<ProfitAndLoss | null>(null);
  const [sheet, setSheet] = useState<BalanceSheet | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'trial') {
        setTrial(await booksApi.trialBalance({ from, to }));
      } else if (tab === 'pl') {
        setPnl(await booksApi.profitAndLoss({ from, to }));
      } else {
        setSheet(await booksApi.balanceSheet(to));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The statement could not be prepared.');
    } finally {
      setLoading(false);
    }
  }, [tab, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const balanced = tab === 'trial' ? trial?.isBalanced : tab === 'bs' ? sheet?.isBalanced : true;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Double-entry ledger"
        title="Financial statements"
        description="These three statements are read straight from the journal, never re-computed from invoices. If the ledger balances, they balance."
        actions={
          <Button variant="secondary" onClick={() => void load()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {TABS.map((item) => (
              <Button
                key={item.id}
                variant={tab === item.id ? 'primary' : 'secondary'}
                onClick={() => setTab(item.id)}
                title={item.caption}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="from">From</Label>
              <Input id="from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="to">To</Label>
              <Input id="to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </div>
            <Button variant="secondary" onClick={() => void load()}>
              Apply
            </Button>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {balanced ? (
            <span className="text-emerald-400">Ledger balanced</span>
          ) : (
            <span className="text-danger">Ledger does not balance — check the journal before trusting these figures</span>
          )}
        </p>
      </Card>

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <>
          {tab === 'trial' && trial ? (
            <Card className="overflow-hidden">
              <div className="border-b border-white/5 px-5 py-4">
                <CardHeader
                  title="Trial balance"
                  description={`${trial.period.from} to ${trial.period.to}`}
                />
              </div>
              {trial.rows.length === 0 ? (
                <EmptyState icon={Scale} title="Nothing posted yet" description="Issue an invoice and the ledger will fill up here." />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                      <th className="px-5 py-2 font-medium">Code</th>
                      <th className="px-5 py-2 font-medium">Head</th>
                      <th className="px-5 py-2 text-right font-medium">Debit</th>
                      <th className="px-5 py-2 text-right font-medium">Credit</th>
                      <th className="px-5 py-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trial.rows.map((row) => (
                      <tr key={row.code} className="border-t border-white/5">
                        <td className="px-5 py-2.5 font-mono text-xs text-slate-500">{row.code}</td>
                        <td className="px-5 py-2.5 text-slate-200">{row.name}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate-400">{formatINR(row.totalDebit)}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate-400">{formatINR(row.totalCredit)}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate-100">
                          {formatINR(row.balance)} <span className="text-[10px] text-slate-600">{row.balanceSide}</span>
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-white/10 bg-white/[0.02]">
                      <td className="px-5 py-3" />
                      <td className="px-5 py-3 text-xs uppercase tracking-[0.14em] text-slate-500">Total</td>
                      <td className="px-5 py-3 text-right tabular-nums font-semibold text-slate-100">{formatINR(trial.totalDebit)}</td>
                      <td className="px-5 py-3 text-right tabular-nums font-semibold text-slate-100">{formatINR(trial.totalCredit)}</td>
                      <td className="px-5 py-3" />
                    </tr>
                  </tbody>
                </table>
              )}
            </Card>
          ) : null}

          {tab === 'pl' && pnl ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="overflow-hidden">
                <div className="border-b border-white/5 px-5 py-4">
                  <CardHeader title="Income" description={`${pnl.period.from} to ${pnl.period.to}`} />
                </div>
                <StatementTable lines={pnl.income} total={pnl.totalIncome} totalLabel="Total income" emptyLabel="No income posted" />
              </Card>
              <Card className="overflow-hidden">
                <div className="border-b border-white/5 px-5 py-4">
                  <CardHeader title="Expenses" description="Direct and indirect, as posted" />
                </div>
                <StatementTable lines={pnl.expenses} total={pnl.totalExpenses} totalLabel="Total expenses" emptyLabel="No expenses posted" />
              </Card>
              <Card className="p-5 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-brass-400/80">Net result</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {pnl.netProfit >= 0 ? 'Profit for the period' : 'Loss for the period'}
                    </p>
                  </div>
                  <p className={`font-display text-3xl tabular-nums ${pnl.netProfit >= 0 ? 'text-emerald-400' : 'text-danger'}`}>
                    {formatINR(Math.abs(pnl.netProfit))}
                  </p>
                </div>
              </Card>
            </div>
          ) : null}

          {tab === 'bs' && sheet ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="overflow-hidden">
                <div className="border-b border-white/5 px-5 py-4">
                  <CardHeader title="Assets" description={`As at ${sheet.asOf}`} />
                </div>
                <StatementTable lines={sheet.assets} total={sheet.totalAssets} totalLabel="Total assets" emptyLabel="No assets posted" />
              </Card>
              <Card className="overflow-hidden">
                <div className="border-b border-white/5 px-5 py-4">
                  <CardHeader title="Liabilities and equity" description={`As at ${sheet.asOf}`} />
                </div>
                <StatementTable
                  lines={[
                    ...sheet.liabilities,
                    ...sheet.equity,
                    ...(sheet.retainedEarnings !== 0
                      ? [{ code: '—', name: 'Retained earnings (current period)', group: 'Equity', amount: sheet.retainedEarnings }]
                      : []),
                  ]}
                  total={sheet.totalLiabilities + sheet.totalEquity + sheet.retainedEarnings}
                  totalLabel="Total liabilities and equity"
                  emptyLabel="Nothing posted"
                />
              </Card>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function StatementTable({
  lines,
  total,
  totalLabel,
  emptyLabel,
}: {
  lines: Array<{ code: string; name: string; group: string | null; amount: number }>;
  total: number;
  totalLabel: string;
  emptyLabel: string;
}) {
  if (lines.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-slate-500">{emptyLabel}</p>;
  }
  return (
    <table className="w-full text-sm">
      <tbody>
        {lines.map((line) => (
          <tr key={`${line.code}-${line.name}`} className="border-t border-white/5 first:border-t-0">
            <td className="px-5 py-2.5 font-mono text-xs text-slate-600">{line.code}</td>
            <td className="px-5 py-2.5 text-slate-200">
              {line.name}
              {line.group ? <span className="ml-2 text-[11px] text-slate-600">{line.group}</span> : null}
            </td>
            <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{formatINR(line.amount)}</td>
          </tr>
        ))}
        <tr className="border-t border-white/10 bg-white/[0.02]">
          <td className="px-5 py-3" />
          <td className="px-5 py-3 text-xs uppercase tracking-[0.14em] text-slate-500">{totalLabel}</td>
          <td className="px-5 py-3 text-right tabular-nums font-semibold text-slate-100">{formatINR(total)}</td>
        </tr>
      </tbody>
    </table>
  );
}
