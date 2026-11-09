'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Building, Check, Sparkles, UserCheck, Users } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { useInvoices } from '@/lib/invoices-context';
import { useToast } from '@/components/toast';
import { GST_RATE, STATUS_OPTIONS, statusMeta } from '@/lib/constants';
import { toNumber } from '@/lib/format';
import type { CrmContactOption, InvoiceStatus } from '@/lib/types';
import { LineItemsEditor, createDraftLine, type DraftLineItem } from './line-items-editor';
import { InvoicePreviewPanel } from './invoice-preview-panel';
import { booksApi } from '@/lib/api';

const SOURCE_OPTIONS = [
  { value: 'MANUAL', label: 'Direct / Manual Invoice' },
  { value: 'CRM', label: 'CRM Deal / Client' },
  { value: 'LMS', label: 'LMS Education / Course Fee' },
  { value: 'ASTROLOGY', label: 'Astrology Consultation' },
  { value: 'YAGYA', label: 'Yagya Ashram Puja / Donation' },
  { value: 'SUBSCRIPTIONS', label: 'SaaS Platform Subscription' },
];

export function CreateInvoiceForm() {
  const router = useRouter();
  const { createInvoice } = useInvoices();
  const { toast } = useToast();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [status, setStatus] = useState<InvoiceStatus>('ISSUED');
  const [sourceModule, setSourceModule] = useState('MANUAL');
  const [sourceRefId, setSourceRefId] = useState('');
  const [items, setItems] = useState<DraftLineItem[]>([createDraftLine()]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Cross-Module CRM Contacts Integration
  const [crmContacts, setCrmContacts] = useState<CrmContactOption[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qName = params.get('customerName');
    const qEmail = params.get('customerEmail');
    const qPhone = params.get('customerPhone');
    const qContactId = params.get('contactId');

    if (qName) setCustomerName(qName);
    if (qEmail) setCustomerEmail(qEmail);
    if (qPhone) setCustomerPhone(qPhone);
    if (qContactId) {
      setSelectedContactId(qContactId);
      setSourceModule('CRM');
      setSourceRefId(qContactId);
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingContacts(true);
    booksApi
      .listCrmContacts()
      .then((contacts) => {
        if (active && Array.isArray(contacts)) {
          setCrmContacts(contacts);
        }
      })
      .catch(() => {
        // Silent fallback - user can always enter manually
      })
      .finally(() => {
        if (active) setLoadingContacts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSelectCrmContact(contactId: string) {
    setSelectedContactId(contactId);
    if (!contactId) return;

    const contact = crmContacts.find((c) => c.id === contactId);
    if (contact) {
      const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ');
      const displayName = contact.company_name ? `${contact.company_name} (${fullName})` : fullName;
      setCustomerName(displayName);
      if (contact.email) setCustomerEmail(contact.email);
      if (contact.phone) setCustomerPhone(contact.phone);
      if (contact.tax_id) setCustomerGstin(contact.tax_id);

      const addressParts = [contact.address, contact.city, contact.state].filter(Boolean);
      if (addressParts.length > 0) setBillingAddress(addressParts.join(', '));

      setSourceModule('CRM');
      setSourceRefId(contact.id);

      toast({
        title: 'CRM Contact details populated',
        description: `Customer details imported from ${displayName}.`,
        tone: 'success',
      });
    }
  }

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
        contactId: selectedContactId || undefined,
        customerEmail: customerEmail.trim() || undefined,
        customerPhone: customerPhone.trim() || undefined,
        customerGstin: customerGstin.trim() || undefined,
        billingAddress: billingAddress.trim() || undefined,
        dueDate: dueDate || undefined,
        invoiceNumber: invoiceNumber.trim() || undefined,
        status,
        sourceModule,
        sourceRefId: sourceRefId.trim() || undefined,
        items: items.map((item) => ({
          description: item.description.trim(),
          qty: toNumber(item.qty),
          unitPrice: toNumber(item.unitPrice),
        })),
      });
      toast({
        title: `Invoice ${created.invoice_number} recorded`,
        description: 'The GST ledger has been updated with cross-module linkage.',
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
        description="The Books engine computes GST at 18%, provides seamless CRM contact linking, and connects cross-module revenue."
        actions={
          <Link href="/invoices" className={buttonStyles({ variant: 'ghost', size: 'md' })}>
            <ArrowLeft className="h-4 w-4" />
            Back to register
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1.5fr_0.75fr] xl:items-start">
        <div className="space-y-4">
          {/* CRM Contact Quick Select Banner */}
          {crmContacts.length > 0 ? (
            <Card className="border-purple-500/20 bg-purple-500/[0.04] p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-purple-500/20 text-purple-300">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-purple-200">
                      Cross-Module Mesh: Select from CRM Contacts
                    </p>
                    <p className="text-[10px] text-slate-400">
                      Auto-fill customer name, GSTIN, email, phone, and address in 1 click.
                    </p>
                  </div>
                </div>
                <div className="sm:w-64">
                  <select
                    value={selectedContactId}
                    onChange={(e) => handleSelectCrmContact(e.target.value)}
                    className="w-full rounded-lg border border-purple-500/30 bg-ink-950/80 px-2.5 py-1.5 text-xs text-purple-100 focus:border-purple-400 focus:outline-none"
                  >
                    <option value="">-- Choose CRM Contact --</option>
                    {crmContacts.map((contact) => (
                      <option key={contact.id} value={contact.id}>
                        {[contact.first_name, contact.last_name].filter(Boolean).join(' ')}
                        {contact.company_name ? ` (${contact.company_name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>
          ) : null}

          <Card className="p-5 sm:p-6">
            <CardHeader
              title="Customer & invoice identity"
              description="Legal details recorded on the official A4 GST tax document."
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Customer name" htmlFor="customer-name" className="sm:col-span-2">
                <Input
                  id="customer-name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  placeholder="Legal or trading name of the customer / organization"
                  maxLength={150}
                  required
                  autoFocus
                />
              </Field>

              <Field label="Customer email" htmlFor="customer-email">
                <Input
                  id="customer-email"
                  type="email"
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  placeholder="billing@customer.com"
                  maxLength={150}
                />
              </Field>

              <Field label="Customer phone" htmlFor="customer-phone">
                <Input
                  id="customer-phone"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  placeholder="+91 98765 43210"
                  maxLength={30}
                />
              </Field>

              <Field label="Customer GSTIN" htmlFor="customer-gstin" hint="15-digit GST identification number">
                <Input
                  id="customer-gstin"
                  value={customerGstin}
                  onChange={(event) => setCustomerGstin(event.target.value.toUpperCase())}
                  placeholder="23AAMCN2157L1Z5"
                  maxLength={20}
                />
              </Field>

              <Field label="Due date" htmlFor="due-date">
                <Input
                  id="due-date"
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                />
              </Field>

              <Field label="Billing address" htmlFor="billing-address" className="sm:col-span-2">
                <Input
                  id="billing-address"
                  value={billingAddress}
                  onChange={(event) => setBillingAddress(event.target.value)}
                  placeholder="Street, City, State, PIN Code"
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

              <Field label="Source Module" htmlFor="source-module" hint="Connected Sovereign Module" className="sm:col-span-2">
                <Select
                  id="source-module"
                  value={sourceModule}
                  onChange={(event) => setSourceModule(event.target.value)}
                >
                  {SOURCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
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
          customerGstin={customerGstin}
          customerEmail={customerEmail}
          sourceModule={sourceModule}
          status={status}
          totals={totals}
        />
      </form>
    </div>
  );
}
