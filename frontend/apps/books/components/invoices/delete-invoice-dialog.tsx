'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Archive, ShieldCheck } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/toast';
import { ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useInvoices } from '@/lib/invoices-context';
import { formatINR, grandTotal } from '@/lib/format';
import type { Invoice } from '@/lib/types';

export function DeleteInvoiceDialog({
  invoice,
  open,
  onClose,
}: {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { deleteInvoice } = useInvoices();
  const { invalidateSession } = useAuth();
  const { toast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    setDeleting(true);
    setError(null);
    try {
      const message = await deleteInvoice(invoice.id);
      toast({
        title: 'Invoice soft-deleted',
        description: message,
        tone: 'success',
      });
      onClose();
      router.replace('/invoices');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SESSION_EXPIRED') {
        invalidateSession();
        return;
      }
      setError(err instanceof Error ? err.message : 'The invoice could not be deleted.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={deleting ? () => undefined : onClose}
      title="Soft-delete this invoice?"
      description="The record will be removed from active views while its history is retained in the ledger."
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose} disabled={deleting}>
            Keep invoice
          </Button>
          <Button variant="danger" size="md" onClick={() => void confirmDelete()} loading={deleting}>
            <Archive className="h-3.5 w-3.5" />
            {deleting ? 'Soft-deleting…' : 'Soft-delete invoice'}
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-xl border border-danger/20 bg-danger/[0.06] p-3.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-200">
            {invoice.invoice_number} · {formatINR(grandTotal(invoice))}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">{invoice.customer_name}</p>
        </div>
      </div>

      <ul className="mt-4 space-y-2.5 text-[11px] leading-relaxed text-slate-500">
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-danger/70" />
          The invoice disappears from the register, dashboard totals and receivables.
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/70" />
          The row is preserved in the database with a deleted flag and timestamp.
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brass-400/70" />
          Physical erasure is never performed, protecting the audit trail.
        </li>
      </ul>

      <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[10px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brass-400/70" />
        Deletion requires OWNER or ADMIN authority on the Core API.
      </div>

      {error ? (
        <p
          className="mt-4 rounded-lg border border-danger/25 bg-danger/[0.07] px-3 py-2 text-xs leading-relaxed text-danger"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
