'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Receipt, RefreshCw } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { CreateExpenseInput, Expense } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatINR } from '@/lib/format';

const CATEGORIES = [
  'RENT',
  'SALARY',
  'PROFESSIONAL_FEES',
  'TRAVEL',
  'OFFICE',
  'MARKETING',
  'UTILITIES',
  'OTHER',
];

const EMPTY: CreateExpenseInput = {
  category: 'RENT',
  vendorName: '',
  amount: 0,
  gstAmount: 0,
  isItcClaimable: false,
  paymentMode: 'BANK',
  expenseDate: new Date().toISOString().slice(0, 10),
};

export function ExpensesView() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreateExpenseInput>(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setExpenses(await booksApi.listExpenses());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Expenses could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await booksApi.createExpense({
        ...form,
        amount: Number(form.amount || 0),
        gstAmount: Number(form.gstAmount || 0),
      });
      setForm(EMPTY);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The expense could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const total = expenses.reduce((sum, row) => sum + Number(row.amount) + Number(row.gst_amount), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Spending"
        title="Expenses"
        description="Rent, salary, travel and everything else the business spends. Each entry posts to its own ledger head, so the profit and loss statement is real."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setShowForm((open) => !open)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New expense
            </Button>
          </>
        }
      />

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {showForm ? (
        <Card className="p-5">
          <CardHeader
            title="Record an expense"
            description="If the bill carries GST and you are eligible, tick the ITC box — the input credit lands in the ledger."
          />
          <form className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submit}>
            <div>
              <Label htmlFor="category">Category</Label>
              <Select
                id="category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category.replace(/_/g, ' ').toLowerCase()}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="vendor">Paid to</Label>
              <Input
                id="vendor"
                value={form.vendorName ?? ''}
                onChange={(event) => setForm({ ...form, vendorName: event.target.value })}
                placeholder="Landlord"
              />
            </div>
            <div>
              <Label htmlFor="date">Date</Label>
              <Input
                id="date"
                type="date"
                value={form.expenseDate ?? ''}
                onChange={(event) => setForm({ ...form, expenseDate: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="amount">Amount (₹, incl. GST)</Label>
              <Input
                id="amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: Number(event.target.value) })}
                required
              />
            </div>
            <div>
              <Label htmlFor="gst">GST portion (₹)</Label>
              <Input
                id="gst"
                type="number"
                min="0"
                step="0.01"
                value={form.gstAmount ?? 0}
                onChange={(event) => setForm({ ...form, gstAmount: Number(event.target.value) })}
              />
            </div>
            <div>
              <Label htmlFor="itc">Input tax credit</Label>
              <Select
                id="itc"
                value={form.isItcClaimable ? 'yes' : 'no'}
                onChange={(event) => setForm({ ...form, isItcClaimable: event.target.value === 'yes' })}
              >
                <option value="no">Not claimable</option>
                <option value="yes">Claim ITC</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="mode">Paid by</Label>
              <Select
                id="mode"
                value={form.paymentMode ?? 'BANK'}
                onChange={(event) => setForm({ ...form, paymentMode: event.target.value })}
              >
                <option value="BANK">Bank</option>
                <option value="CASH">Cash</option>
              </Select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save expense
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-white/5 px-5 py-4">
          <CardHeader
            title="Expense register"
            description={`${expenses.length} entr${expenses.length === 1 ? 'y' : 'ies'} · ${formatINR(total)} total`}
          />
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses yet"
            description="Record your first expense — rent is usually the easiest one to start with."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-5 py-2 font-medium">Date</th>
                <th className="px-5 py-2 font-medium">Category</th>
                <th className="px-5 py-2 font-medium">Paid to</th>
                <th className="px-5 py-2 text-right font-medium">Net</th>
                <th className="px-5 py-2 text-right font-medium">GST</th>
                <th className="px-5 py-2 text-right font-medium">ITC</th>
                <th className="px-5 py-2 text-right font-medium">Ledger</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-t border-white/5">
                  <td className="px-5 py-2.5 text-slate-500">{formatDate(expense.expense_date)}</td>
                  <td className="px-5 py-2.5 text-slate-200">{expense.category.replace(/_/g, ' ')}</td>
                  <td className="px-5 py-2.5 text-slate-500">{expense.vendor_name ?? '—'}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{formatINR(expense.amount)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-400">{formatINR(expense.gst_amount)}</td>
                  <td className="px-5 py-2.5 text-right text-[11px]">
                    {expense.is_itc_claimable ? <span className="text-emerald-400">Claimed</span> : <span className="text-slate-600">—</span>}
                  </td>
                  <td className="px-5 py-2.5 text-right text-[11px]">
                    {expense.journal_entry_id ? <span className="text-emerald-400">Posted</span> : <span className="text-amber-400">Pending</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
