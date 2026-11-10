'use client';

import { useCallback, useEffect, useState } from 'react';
import { FileMinus2, Plus, RefreshCw } from 'lucide-react';
import { booksApi } from '@/lib/api';
import type { CreditNote, Invoice } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Select, Textarea } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatINR } from '@/lib/format';

export function CreditNotesView() {
  const [notes, setNotes] = useState<CreditNote[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [invoiceId, setInvoiceId] = useState('');
  const [reason, setReason] = useState('');
  const [noteDate, setNoteDate] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [noteList, invoiceList] = await Promise.all([
        booksApi.listCreditNotes(),
        booksApi.listInvoices({ status: 'ISSUED' }),
      ]);
      setNotes(noteList);
      setInvoices(invoiceList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credit notes could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!invoiceId) {
      setError('Choose the invoice this credit note belongs to.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await booksApi.createCreditNote({
        invoiceId,
        reason: reason.trim() || undefined,
        noteDate,
        fullCredit: true,
      });
      setInvoiceId('');
      setReason('');
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The credit note could not be issued.');
    } finally {
      setSaving(false);
    }
  }

  const selected = invoices.find((invoice) => invoice.id === invoiceId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales returns"
        title="Credit notes"
        description="A credit note always points at the invoice it reverses. It carries its own consecutive series, reverses revenue and output GST in the ledger, and never edits the original bill."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button variant="primary" onClick={() => setShowForm((open) => !open)}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Issue credit note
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
            title="Issue a credit note"
            description="The full invoice value is credited and the ledger is reversed in the same transaction."
          />
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
            <div className="sm:col-span-2">
              <Label htmlFor="cn-invoice">Original invoice</Label>
              <Select id="cn-invoice" value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}>
                <option value="">Select an invoice</option>
                {invoices.map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_number} — {invoice.customer_name} — {formatINR(Number(invoice.total_amount) + Number(invoice.tax_amount))}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="cn-date">Credit note date</Label>
              <Input id="cn-date" type="date" value={noteDate} onChange={(event) => setNoteDate(event.target.value)} />
            </div>
            <div>
              <Label htmlFor="cn-reason">Reason</Label>
              <Input
                id="cn-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Goods returned — damaged in transit"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="cn-summary">Summary</Label>
              <Textarea
                id="cn-summary"
                readOnly
                value={
                  selected
                    ? `Crediting ${formatINR(Number(selected.total_amount) + Number(selected.tax_amount))} against ${selected.invoice_number}.`
                    : 'Select an invoice to see what will be reversed.'
                }
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                Issue credit note
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-white/5 px-5 py-4">
          <CardHeader title="Issued credit notes" description={`${notes.length} note${notes.length === 1 ? '' : 's'} this year`} />
        </div>

        {loading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : notes.length === 0 ? (
          <EmptyState
            icon={FileMinus2}
            title="No credit notes yet"
            description="When a customer returns goods or a bill is overcharged, issue a credit note here instead of editing the invoice."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-5 py-2 font-medium">Note</th>
                <th className="px-5 py-2 font-medium">Date</th>
                <th className="px-5 py-2 font-medium">Reason</th>
                <th className="px-5 py-2 text-right font-medium">Taxable</th>
                <th className="px-5 py-2 text-right font-medium">GST</th>
                <th className="px-5 py-2 text-right font-medium">Total</th>
                <th className="px-5 py-2 text-right font-medium">Ledger</th>
              </tr>
            </thead>
            <tbody>
              {notes.map((note) => {
                const gst = Number(note.cgst_amount) + Number(note.sgst_amount) + Number(note.igst_amount);
                return (
                  <tr key={note.id} className="border-t border-white/5">
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-300">{note.note_number}</td>
                    <td className="px-5 py-2.5 text-slate-400">{formatDate(note.note_date)}</td>
                    <td className="px-5 py-2.5 text-slate-500">{note.reason ?? '—'}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{formatINR(note.taxable_amount)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-300">{formatINR(gst)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-slate-100">{formatINR(note.total_amount)}</td>
                    <td className="px-5 py-2.5 text-right text-[11px]">
                      {note.journal_entry_id ? (
                        <span className="text-emerald-400">Posted</span>
                      ) : (
                        <span className="text-amber-400">Pending</span>
                      )}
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
