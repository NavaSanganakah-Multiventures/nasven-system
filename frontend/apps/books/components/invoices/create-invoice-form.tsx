'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { useInvoices } from '@/lib/invoices-context';
import { useToast } from '@/components/toast';
import { GST_RATE, STATUS_OPTIONS, statusMeta } from '@/lib/constants';
import { toNumber } from '@/lib/format';
import type { InvoiceStatus } from '@/lib/types';
import { LineItemsEditor, createDraftLine, type DraftLineItem } from './line-items-editor';
import { InvoicePreviewPanel } from './invoice-preview-panel';

export function CreateInvoiceForm() {
  const router = useRouter();
  const { createInvoice } = useInvoices();
  const { toast } = useToast();
  const [customerName, setCustomerName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [status, setStatus] = useState<InvoiceStatus>('ISSUED');
  const [items, setItems] = useState<DraftLineItem[]>([createDraftLine()]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totals = useMemo(() => {
    const subtotal = items.reduce(
      (sum, item) => sum + toNumber(item.qty) * toNumber(item.unitPrice),
      0
    );
    const tax = Number((subtotal * GST_RATE).toFixed(2));
    return { subtotal, tax, grandTotal: subtotal + tax };
  }, [items]);

  function validate(): string | null {
    if (!customerName.trim()) return 'Customer name is required.';
    if (invoiceNumber.trim().length > 80) return 'Invoice number must be 80 characters or fewer.';
    if (items.length === 0) return 'Add at least one line item.';
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.description.trim()) return `Line ${index + 1}: description is required.`;
      if (toNumber(item.qty) <= 0) return `Line ${index + 1}: quantity must be greater than zero.`;
      if (toNumber(item.unitPrice) < 0) return `Line ${index + 1}: unit price cannot be negative.`;
    }
    if (totals.subtotal <= 0) return 'The invoice value must be greater than zero.';
    return null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const created = await createInvoice({
        customerName: customerName.trim(),
        invoiceNumber: invoiceNumber.trim() || undefined,
        status,
        items: items.map((item) => ({
          description: item.description.trim(),
          qty: toNumber(item.qty),
          unitPrice: toNumber(item.unitPrice),
        })),
      });
      toast({
        title: `Invoice ${created.invoice_number} recorded`,
        description: 'The GST ledger has been updated with the new record.',
        tone: 'success',
      });
      router.push(`/invoices/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The invoice could not be created.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="New GST invoice"
        title="Write a new record."
        description="The Books engine computes GST at 18% and assigns a server-side invoice number when one is left blank."
        actions={
          <Link href="/invoices" className={buttonStyles({ variant: 'ghost', size: 'md' })}>
            <ArrowLeft className="h-4 w-4" />
            Back to register
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1.5fr_0.75fr] xl:items-start">
        <div className="space-y-4">
          <Card className="p-5 sm:p-6">
            <CardHeader
              title="Customer & invoice identity"
              description="Only fields supported by the Books API are recorded."
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" htmlFor="customer-name" className="sm:col-span-2">
                <Input
                  id="customer-name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Legal or trading name of the customer"
                  maxLength={150}
                  required
                  autoFocus
                />
              </Field>
              <Field
                label="Invoice number"
                htmlFor="invoice-number"
                hint="Optional. Leave blank to let the server generate one."
              >
                <Input
                  id="invoice-number"
                  value={invoiceNumber}
                  onChange={(event) => setInvoiceNumber(event.target.value)}
                  placeholder="INV-2026-0001"
                  maxLength={80}
                />
              </Field>
              <Field label="Status" htmlFor="invoice-status" hint={statusMeta(status).description}>
                <Select
                  id="invoice-status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as InvoiceStatus)}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {statusMeta(option).label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <CardHeader
              title="Line items"
              description="Quantities and unit prices are stored as the invoice's taxable base."
            />
            <div className="mt-5">
              <LineItemsEditor items={items} onChange={setItems} />
            </div>
          </Card>

          {error ? (
            <div
              className="rounded-xl border border-danger/25 bg-danger/[0.07] px-4 py-3 text-xs leading-relaxed text-danger"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link href="/invoices" className={buttonStyles({ variant: 'secondary', size: 'md' })}>
              Cancel
            </Link>
            <Button type="submit" variant="primary" size="md" loading={submitting}>
              {submitting ? 'Recording invoice…' : 'Record invoice'}
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </div>
        </div>

        <InvoicePreviewPanel
          invoiceNumber={invoiceNumber}
          customerName={customerName}
          status={status}
          totals={totals}
        />
      </form>
    </div>
  );
}
