'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Copy, CreditCard, FileQuestion, Printer, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { Button, buttonStyles } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { InvoiceDocument } from './invoice-document';
import { InvoiceRecordPanel } from './invoice-record-panel';
import { CustomerLedgerCard } from './customer-ledger-card';
import { DeleteInvoiceDialog } from './delete-invoice-dialog';
import { RecordPaymentDialog } from './record-payment-dialog';
import { ApiError, booksApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/components/toast';
import type { Invoice, InvoiceStatus } from '@/lib/types';

export function InvoiceDetailView({ id }: { id: string }) {
  const { invalidateSession } = useAuth();
  const { toast } = useToast();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  useEffect(() => {
    let active = true;

    booksApi
      .getInvoice(id)
      .then((data) => {
        if (active) setInvoice(data);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.code === 'SESSION_EXPIRED') {
          invalidateSession();
          return;
        }
        if (err instanceof ApiError && (err.status === 404 || err.code === 'NOT_FOUND')) {
          setInvoice(null);
          setNotFound(true);
          return;
        }
        setError(err instanceof Error ? err.message : 'The invoice could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadKey, invalidateSession]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    setReloadKey((key) => key + 1);
  }, []);

  async function handleStatusChange(newStatus: InvoiceStatus) {
    if (!invoice) return;
    try {
      const updated = await booksApi.updateInvoiceStatus(invoice.id, newStatus);
      setInvoice((prev) => (prev ? { ...prev, ...updated, status: newStatus } : null));
      toast({
        title: `Status updated to ${newStatus}`,
        description: `Invoice ${invoice.invoice_number} is now marked as ${newStatus}.`,
        tone: 'success',
      });
    } catch (err: any) {
      toast({
        title: 'Status update failed',
        description: err.message || 'Unable to update invoice status.',
        tone: 'error',
      });
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: 'Invoice link copied',
        description: 'The record URL is now on your clipboard.',
        tone: 'success',
      });
    } catch {
      toast({
        title: 'Link could not be copied',
        description: 'Your browser blocked clipboard access. Copy the address bar instead.',
        tone: 'error',
      });
    }
  }

  return (
    <div className="space-y-5">
      <div className="print-hide">
        <PageHeader
          eyebrow="Invoice record"
          title={invoice ? invoice.invoice_number : 'Invoice detail'}
          description={
            invoice
              ? `Live record from the Books API for ${invoice.customer_name}.`
              : 'Fetching the live record from the Books API.'
          }
          actions={
            <>
              <Link href="/invoices" className={buttonStyles({ variant: 'ghost', size: 'md' })}>
                <ArrowLeft className="h-4 w-4" />
                Register
              </Link>
              {invoice ? (
                <>
                  {invoice.status !== 'PAID' && !invoice.is_deleted ? (
                    <Button variant="primary" size="md" onClick={() => setPaymentOpen(true)}>
                      <CreditCard className="h-4 w-4" />
                      Record payment
                    </Button>
                  ) : null}
                  <Button variant="secondary" size="md" onClick={() => void copyLink()}>
                    <Copy className="h-4 w-4" />
                    Copy link
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => window.open(booksApi.getInvoicePdfUrl(invoice.id, true), '_blank')}
                  >
                    <Printer className="h-4 w-4" />
                    Tax Invoice PDF
                  </Button>
                  <Button
                    variant="danger"
                    size="md"
                    onClick={() => setDeleteOpen(true)}
                    disabled={invoice.is_deleted}
                  >
                    <Trash2 className="h-4 w-4" />
                    Soft-delete
                  </Button>
                </>
              ) : null}
            </>
          }
        />
      </div>

      {error ? (
        <ErrorState title="The invoice could not be loaded" message={error} onRetry={retry} className="print-hide" />
      ) : null}

      {loading ? <DetailSkeleton /> : null}

      {!loading && notFound ? (
        <Card className="print-hide">
          <EmptyState
            icon={FileQuestion}
            title="Invoice not found"
            description="The Books API does not hold a record with this identifier for your active organization. It may have been removed or the link may be incorrect."
            action={
              <Link href="/invoices" className={buttonStyles({ variant: 'primary', size: 'md' })}>
                <ArrowLeft className="h-4 w-4" />
                Back to register
              </Link>
            }
          />
        </Card>
      ) : null}

      {!loading && invoice ? (
        <>
          {invoice.is_deleted ? (
            <div
              className="print-hide rounded-xl border border-danger/25 bg-danger/[0.06] px-4 py-3 text-xs leading-relaxed text-danger"
              role="status"
            >
              This invoice has been soft-deleted on{' '}
              {invoice.deleted_at ? formatDateTime(invoice.deleted_at) : 'an earlier date'}. The record is preserved for
              audit and is no longer part of the active register.
            </div>
          ) : null}

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
            <div className="min-w-0">
              <InvoiceDocument invoice={invoice} />
            </div>

            <div className="space-y-4 print-hide">
              <InvoiceRecordPanel
                invoice={invoice}
                onDelete={() => setDeleteOpen(true)}
                onStatusChange={handleStatusChange}
              />
              <CustomerLedgerCard invoice={invoice} />
            </div>
          </div>

          <DeleteInvoiceDialog invoice={invoice} open={deleteOpen} onClose={() => setDeleteOpen(false)} />
          <RecordPaymentDialog
            invoice={invoice}
            open={paymentOpen}
            onClose={() => setPaymentOpen(false)}
            onSuccess={(updated) => setInvoice(updated)}
          />
        </>
      ) : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Skeleton className="h-[720px] w-full rounded-2xl" />
      <div className="space-y-4">
        <Skeleton className="h-80 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    </div>
  );
}
