'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpenCheck, Plus, RefreshCw, ShieldCheck } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { AccountType, CreateAccountInput, LedgerAccount } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/format';

const TYPE_ORDER: AccountType[] = ['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'];

const TYPE_LABEL: Record<AccountType, string> = {
  ASSET: 'Assets',
  LIABILITY: 'Liabilities',
  EQUITY: 'Equity',
  INCOME: 'Income',
  EXPENSE: 'Expenses',
};

const EMPTY_FORM: CreateAccountInput = {
  code: '',
  name: '',
  accountType: 'EXPENSE',
  accountGroup: '',
};

export function AccountsView() {
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CreateAccountInput>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAccounts(await booksApi.listAccounts());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ledger heads could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const map = new Map<AccountType, LedgerAccount[]>();
    TYPE_ORDER.forEach((type) => map.set(type, []));
    accounts.forEach((account) => {
      const bucket = map.get(account.account_type);
      if (bucket) bucket.push(account);
    });
    return map;
  }, [accounts]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await booksApi.createAccount(form);
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The ledger head could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Double-entry ledger"
        title="Chart of accounts"
        description="Every rupee in NASVEN Books lands on one of these heads. System heads are protected and cannot be deleted — they are what keeps the trial balance honest."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" size="md" onClick={() => setShowForm((open) => !open)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New head
            </Button>
          </>
        }
      />

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {showForm ? (
        <Card className="p-5">
          <CardHeader title="Add a ledger head" description="Use a code that fits your series, for example 5400 for Travel." />
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div>
              <Label htmlFor="code">Code</Label>
              <Input
                id="code"
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                placeholder="5400"
                required
              />
            </div>
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Travel and conveyance"
                required
              />
            </div>
            <div>
              <Label htmlFor="type">Type</Label>
              <Select
                id="type"
                value={form.accountType}
                onChange={(event) => setForm({ ...form, accountType: event.target.value as AccountType })}
              >
                {TYPE_ORDER.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_LABEL[type]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="group">Group (optional)</Label>
              <Input
                id="group"
                value={form.accountGroup ?? ''}
                onChange={(event) => setForm({ ...form, accountGroup: event.target.value })}
                placeholder="Indirect Expense"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save head
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : accounts.length === 0 ? (
        <Card className="p-2">
          <EmptyState
            icon={BookOpenCheck}
            title="No ledger heads yet"
            description="The system seeds fifteen standard heads on first use. Refresh once the API is reachable."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {TYPE_ORDER.map((type) => {
            const rows = grouped.get(type) ?? [];
            if (rows.length === 0) return null;
            return (
              <Card key={type} className="overflow-hidden">
                <div className="border-b border-white/5 px-5 py-3">
                  <h2 className="text-sm font-semibold tracking-tight text-slate-100">{TYPE_LABEL[type]}</h2>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                      <th className="px-5 py-2 font-medium">Code</th>
                      <th className="px-5 py-2 font-medium">Head</th>
                      <th className="px-5 py-2 font-medium">Group</th>
                      <th className="px-5 py-2 text-right font-medium">Opening</th>
                      <th className="px-5 py-2 text-right font-medium">Protection</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((account) => (
                      <tr key={account.id} className="border-t border-white/5">
                        <td className="px-5 py-2.5 font-mono text-xs text-slate-400">{account.code}</td>
                        <td className="px-5 py-2.5 text-slate-200">{account.name}</td>
                        <td className="px-5 py-2.5 text-slate-500">{account.account_group ?? '—'}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">
                          {formatINR(account.opening_balance)}
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          {account.is_system ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-brass-300">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              System
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-600">Custom</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
