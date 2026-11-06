'use client';

import { useState } from 'react';
import { CreditCard, IndianRupee } from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/toast';
import { ApiError, booksApi } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatINR, grandTotal, toNumber } from '@/lib/format';
import type { Invoice } from '@/lib/types';

export function RecordPaymentDialog({
  invoice,
  open,
  onClose,
  onSuccess,
}: {
  invoice: Invoice;
  open: boolean;
  onClose: () => void;
  onSuccess: (updatedInvoice: Invoice) => void;
}) {
  const { invalidateSession } = useAuth();
  const { toast } = useToast();

  const total = grandTotal(invoice);
  const paid = toNumber(invoice.paid_amount);
  const balance = Math.max(0, total - paid);

  const [amount, setAmount] = useState<string>(balance > 0 ? balance.toFixed(2) : '0.00');
  const [method, setMethod] = useState<string>('UPI');
  const [ref, setRef] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Please enter a valid payment amount greater than zero.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await booksApi.recordPayment(invoice.id, {
        amount: numAmount,
        paymentMethod: method,
        transactionReference: ref.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      toast({
        title: 'Payment recorded',
        description: `Successfully recorded ${formatINR(numAmount)} on ${invoice.invoice_number}.`,
        tone: 'success',
      });

      onSuccess(res.invoice);
      onClose();
    } catch (err: any) {
      if (err instanceof ApiError && err.code === 'SESSION_EXPIRED') {
        invalidateSession();
        return;
      }
      setError(err?.message || 'Unable to record payment.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={loading ? () => undefined : onClose}
      title="Record Payment Receipt"
      description={`Record incoming settlement for ${invoice.invoice_number} (${invoice.customer_name}). Balance Due: ${formatINR(balance)}.`}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" size="md" onClick={handleRecord} loading={loading}>
            <CreditCard className="h-4 w-4" />
            {loading ? 'Recording…' : 'Record Payment'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleRecord} className="space-y-4 py-2">
        {error ? (
          <div className="rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-2 text-xs text-red-300">
            {error}
          </div>
        ) : null}

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Settlement Amount (₹) *
          </label>
          <div className="relative">
            <IndianRupee className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
              placeholder="0.00"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Payment Method *
          </label>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
          >
            <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
            <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS / IMPS)</option>
            <option value="CARD">Credit / Debit Card</option>
            <option value="CASH">Cash</option>
            <option value="CHEQUE">Cheque</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Transaction UTR / Reference ID
          </label>
          <input
            type="text"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
            placeholder="e.g. UTR-491829012"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Internal Settlement Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500"
            placeholder="Optional reference notes"
          />
        </div>
      </form>
    </Modal>
  );
}

