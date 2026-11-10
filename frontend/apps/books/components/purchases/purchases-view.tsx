'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Truck } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { CreatePurchaseBillInput, ItcSummary, PurchaseBill, Vendor } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatINR } from '@/lib/format';

const EMPTY: CreatePurchaseBillInput = {
  vendorName: '',
  vendorGstin: '',
  billNumber: '',
  billDate: new Date().toISOString().slice(0, 10),
  itcEligible: true,
  items: [{ description: '', qty: 1, unitPrice: 0, gstRate: 18 }],
};

export function PurchasesView() {
  const [bills, setBills] = useState<PurchaseBill[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [itc, setItc] = useState<ItcSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<CreatePurchaseBillInput>(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [billList, vendorList, summary] = await Promise.all([
        booksApi.listPurchaseBills(),
        booksApi.listVendors(),
        booksApi.itcSummary(),
      ]);
      setBills(billList);
      setVendors(vendorList);
      setItc(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purchase bills could not be loaded.');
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
      await booksApi.createPurchaseBill({
        ...form,
        items: form.items.map((item) => ({
          description: item.description,
          qty: Number(item.qty || 1),
          unitPrice: Number(item.unitPrice || 0),
          gstRate: Number(item.gstRate ?? 18),
        })),
      });
      setForm(EMPTY);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The purchase bill could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function pay(bill: PurchaseBill) {
    const outstanding = Number(bill.total_amount) - Number(bill.paid_amount);
    try {
      await booksApi.payPurchaseBill(bill.id, outstanding, 'NEFT');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The payment could not be recorded.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Payables"
        title="Purchase bills"
        description="Vendor bills carry the input tax credit. Every bill posts to the ledger the moment it is saved — Dr purchases, Dr input GST, Cr accounts payable."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setShowForm((open) => !open)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New bill
            </Button>
          </>
        }
      />

      {error ? (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {itc ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Input tax this month</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-slate-100">{formatINR(itc.totalInputTax)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Claimable</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-emerald-400">{formatINR(itc.claimableTax)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Not claimable</p>
            <p className="mt-1 font-display text-2xl tabular-nums text-slate-400">{formatINR(itc.ineligibleTax)}</p>
          </Card>
        </div>
      ) : null}

      {showForm ? (
        <Card className="p-5">
          <CardHeader title="Record a vendor bill" description="GST is split automatically from the vendor GSTIN and your own state." />
          <form className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" onSubmit={submit}>
            <div>
              <Label htmlFor="vendor">Vendor</Label>
              <Select
                id="vendor"
                value={form.vendorId ?? ''}
                onChange={(event) => {
                  const vendor = vendors.find((v) => v.id === event.target.value);
                  setForm({
                    ...form,
                    vendorId: event.target.value || undefined,
                    vendorName: vendor?.name ?? form.vendorName,
                    vendorGstin: vendor?.gstin ?? form.vendorGstin,
                  });
                }}
              >
                <option value="">Type a new vendor</option>
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="vendor-name">Vendor name</Label>
              <Input
                id="vendor-name"
                value={form.vendorName}
                onChange={(event) => setForm({ ...form, vendorName: event.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="vendor-gstin">Vendor GSTIN</Label>
              <Input
                id="vendor-gstin"
                value={form.vendorGstin ?? ''}
                onChange={(event) => setForm({ ...form, vendorGstin: event.target.value })}
                placeholder="23AAACB1234C1ZX"
              />
            </div>
            <div>
              <Label htmlFor="bill-no">Bill number</Label>
              <Input
                id="bill-no"
                value={form.billNumber}
                onChange={(event) => setForm({ ...form, billNumber: event.target.value })}
                required
              />
            </div>
            <div>
              <Label htmlFor="bill-date">Bill date</Label>
              <Input
                id="bill-date"
                type="date"
                value={form.billDate ?? ''}
                onChange={(event) => setForm({ ...form, billDate: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="itc">ITC</Label>
              <Select
                id="itc"
                value={form.itcEligible === false ? 'no' : 'yes'}
                onChange={(event) => setForm({ ...form, itcEligible: event.target.value === 'yes' })}
              >
                <option value="yes">Claim input tax credit</option>
                <option value="no">Not claimable (add to cost)</option>
              </Select>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Label>Item</Label>
                <Input
                  value={form.items[0]?.description ?? ''}
                  onChange={(event) =>
                    setForm({ ...form, items: [{ ...form.items[0], description: event.target.value }] })
                  }
                  placeholder="Raw material"
                  required
                />
              </div>
              <div>
                <Label>Qty</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.items[0]?.qty ?? 1}
                  onChange={(event) => setForm({ ...form, items: [{ ...form.items[0], qty: Number(event.target.value) }] })}
                />
              </div>
              <div>
                <Label>Rate (₹)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.items[0]?.unitPrice ?? 0}
                  onChange={(event) =>
                    setForm({ ...form, items: [{ ...form.items[0], unitPrice: Number(event.target.value) }] })
                  }
                />
              </div>
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Save bill
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-white/5 px-5 py-4">
          <CardHeader title="Purchase register" description={`${bills.length} bill${bills.length === 1 ? '' : 's'}`} />
        </div>
        {loading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : bills.length === 0 ? (
          <EmptyState
            icon={Truck}
            title="No purchase bills yet"
            description="Add your first vendor bill. Its input tax credit will appear in the GST summary straight away."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-5 py-2 font-medium">Bill</th>
                <th className="px-5 py-2 font-medium">Vendor</th>
                <th className="px-5 py-2 font-medium">Date</th>
                <th className="px-5 py-2 text-right font-medium">Taxable</th>
                <th className="px-5 py-2 text-right font-medium">Tax</th>
                <th className="px-5 py-2 text-right font-medium">Total</th>
                <th className="px-5 py-2 text-right font-medium">Status</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => {
                const tax = Number(bill.cgst_amount) + Number(bill.sgst_amount) + Number(bill.igst_amount);
                const outstanding = Number(bill.total_amount) - Number(bill.paid_amount);
                return (
                  <tr key={bill.id} className="border-t border-white/5">
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-300">{bill.bill_number}</td>
                    <td className="px-5 py-2.5 text-slate-200">{bill.vendor_name}</td>
                    <td className="px-5 py-2.5 text-slate-500">{formatDate(bill.bill_date)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-400">{formatINR(bill.taxable_amount)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-400">{formatINR(tax)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-100">{formatINR(bill.total_amount)}</td>
                    <td className="px-5 py-2.5 text-right text-[11px]">
                      <span className={bill.status === 'PAID' ? 'text-emerald-400' : 'text-amber-400'}>{bill.status}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      {outstanding > 0 ? (
                        <Button size="sm" variant="secondary" onClick={() => void pay(bill)}>
                          Pay {formatINR(outstanding)}
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
