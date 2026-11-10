'use client';

import { useCallback, useEffect, useState } from 'react';
import { Package, Plus, RefreshCw, Search } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { BooksItem, CreateItemInput } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/format';

const GST_RATES = [0, 0.25, 3, 5, 12, 18, 28];

const EMPTY_FORM: CreateItemInput = {
  name: '',
  sku: '',
  hsnSac: '',
  uom: 'NOS',
  rate: 0,
  gstRate: 18,
  isService: false,
};

export function ItemsView() {
  const [items, setItems] = useState<BooksItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreateItemInput>(EMPTY_FORM);

  const load = useCallback(async (query?: string) => {
    setLoading(true);
    setError(null);
    try {
      setItems(await booksApi.listItems(query));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The item master could not be loaded.');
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
      await booksApi.createItem(form);
      setForm(EMPTY_FORM);
      setShowForm(false);
      await load(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The item could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Masters"
        title="Items and services"
        description="Every invoice line should come from here, so the HSN/SAC code and the GST rate are never typed by hand. An invoice keeps its own snapshot, so changing a rate today never rewrites an old bill."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load(search)}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setShowForm((open) => !open)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New item
            </Button>
          </>
        }
      />

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {showForm ? (
        <Card className="p-5">
          <CardHeader title="Add an item or service" description="A service carries a SAC code; goods carry an HSN code." />
          <form className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submit}>
            <div className="sm:col-span-2">
              <Label htmlFor="item-name">Name</Label>
              <Input
                id="item-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="GST filing assistance"
                required
              />
            </div>
            <div>
              <Label htmlFor="item-sku">SKU (optional)</Label>
              <Input
                id="item-sku"
                value={form.sku ?? ''}
                onChange={(event) => setForm({ ...form, sku: event.target.value })}
                placeholder="SVC-GST-01"
              />
            </div>
            <div>
              <Label htmlFor="item-hsn">HSN / SAC</Label>
              <Input
                id="item-hsn"
                value={form.hsnSac ?? ''}
                onChange={(event) => setForm({ ...form, hsnSac: event.target.value })}
                placeholder="998221"
              />
            </div>
            <div>
              <Label htmlFor="item-uom">Unit</Label>
              <Input
                id="item-uom"
                value={form.uom ?? 'NOS'}
                onChange={(event) => setForm({ ...form, uom: event.target.value })}
                placeholder="NOS"
              />
            </div>
            <div>
              <Label htmlFor="item-rate">Rate (₹)</Label>
              <Input
                id="item-rate"
                type="number"
                min="0"
                step="0.01"
                value={form.rate ?? 0}
                onChange={(event) => setForm({ ...form, rate: Number(event.target.value) })}
              />
            </div>
            <div>
              <Label htmlFor="item-gst">GST rate</Label>
              <Select
                id="item-gst"
                value={String(form.gstRate ?? 18)}
                onChange={(event) => setForm({ ...form, gstRate: Number(event.target.value) })}
              >
                {GST_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}%
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="item-kind">Kind</Label>
              <Select
                id="item-kind"
                value={form.isService ? 'service' : 'goods'}
                onChange={(event) => setForm({ ...form, isService: event.target.value === 'service' })}
              >
                <option value="goods">Goods</option>
                <option value="service">Service</option>
              </Select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save item
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-white/5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <CardHeader title="Item master" description={`${items.length} active item${items.length === 1 ? '' : 's'}`} />
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" aria-hidden="true" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void load(search);
                }}
                placeholder="Search name, SKU or HSN"
                className="pl-9"
              />
            </div>
            <Button variant="secondary" onClick={() => void load(search)}>
              Search
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No items yet"
            description="Add your first item or service. Once it exists here, invoices pick its HSN code and GST rate automatically."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-5 py-2 font-medium">Item</th>
                <th className="px-5 py-2 font-medium">HSN / SAC</th>
                <th className="px-5 py-2 font-medium">Unit</th>
                <th className="px-5 py-2 text-right font-medium">Rate</th>
                <th className="px-5 py-2 text-right font-medium">GST</th>
                <th className="px-5 py-2 text-right font-medium">Kind</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-white/5">
                  <td className="px-5 py-2.5">
                    <span className="text-slate-200">{item.name}</span>
                    {item.sku ? <span className="ml-2 text-[11px] text-slate-600">{item.sku}</span> : null}
                  </td>
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-400">{item.hsn_sac ?? '—'}</td>
                  <td className="px-5 py-2.5 text-slate-500">{item.uom}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{formatINR(item.rate)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{Number(item.gst_rate)}%</td>
                  <td className="px-5 py-2.5 text-right text-[11px] text-slate-500">
                    {item.is_service ? 'Service' : 'Goods'}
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
