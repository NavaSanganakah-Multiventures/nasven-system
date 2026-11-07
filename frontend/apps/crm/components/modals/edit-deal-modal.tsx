'use client';

import React, { useState, useEffect } from 'react';
import { X, Receipt, CheckCircle, ArrowRight, DollarSign, Calendar, Sparkles } from 'lucide-react';
import { useCrm } from '@/lib/crm-context';
import { DealStage, UpdateDealInput } from '@/lib/types';

export function EditDealModal() {
  const { editingDeal, setEditingDeal, updateDeal, convertDealToInvoice, showToast } = useCrm();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [probability, setProbability] = useState<number>(20);
  const [stage, setStage] = useState<DealStage>('QUALIFICATION');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  useEffect(() => {
    if (editingDeal) {
      setTitle(editingDeal.title || '');
      setAmount(Number(editingDeal.amount || 0));
      setProbability(Number(editingDeal.probability || 20));
      setStage(editingDeal.pipeline_stage || 'QUALIFICATION');
      setExpectedCloseDate(editingDeal.expected_close_date ? editingDeal.expected_close_date.slice(0, 10) : '');
      setNotes(editingDeal.notes || '');
    }
  }, [editingDeal]);

  if (!editingDeal) return null;

  const invoiceNumber = (editingDeal.custom_fields as any)?.invoiceNumber;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Deal title is required');
      return;
    }

    setIsSaving(true);
    try {
      const input: UpdateDealInput = {
        title: title.trim(),
        amount: Number(amount),
        probability: Number(probability),
        pipelineStage: stage,
        expectedCloseDate: expectedCloseDate || null,
        notes: notes.trim() || null,
      };
      await updateDeal(editingDeal.id, input);
      setEditingDeal(null);
    } catch {
      showToast('Failed to save deal');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConvertToInvoice = async () => {
    setIsConverting(true);
    try {
      await convertDealToInvoice(editingDeal.id);
      setEditingDeal(null);
    } catch {
      // Handled in context toast
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
              <span>Edit Deal #{editingDeal.id.slice(0, 8)}</span>
              {invoiceNumber && (
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                  Invoice: {invoiceNumber}
                </span>
              )}
            </h2>
            <p className="text-xs text-neutral-500">
              Update milestone, valuation, stage, or convert to Books invoice
            </p>
          </div>
          <button
            onClick={() => setEditingDeal(null)}
            className="p-1 rounded-lg text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
          {/* Title */}
          <div>
            <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
              Deal Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-medium"
            />
          </div>

          {/* Amount & Probability */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Valuation Amount (₹ INR) *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-neutral-400 font-mono">₹</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  required
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full pl-7 pr-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white font-mono outline-none focus:border-sky-500 font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Win Probability ({probability}%)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={probability}
                onChange={(e) => setProbability(Number(e.target.value))}
                className="w-full accent-sky-500 mt-2"
              />
            </div>
          </div>

          {/* Stage & Close Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Pipeline Stage
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as DealStage)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-mono text-[11px]"
              >
                <option value="QUALIFICATION">01. QUALIFICATION</option>
                <option value="PROPOSAL">02. PROPOSAL</option>
                <option value="NEGOTIATION">03. NEGOTIATION</option>
                <option value="CLOSED_WON">04. CLOSED_WON</option>
                <option value="CLOSED_LOST">05. CLOSED_LOST</option>
              </select>
            </div>

            <div>
              <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
                Expected Close Date
              </label>
              <input
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500 font-mono text-[11px]"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-neutral-700 dark:text-neutral-300 font-medium mb-1">
              Internal Strategy & Next Steps Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white outline-none focus:border-sky-500 leading-relaxed"
            />
          </div>

          {/* Rule 09 Sovereign Cross-Module Mesh: 1-Click Books Invoice Generation */}
          <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/60 dark:bg-indigo-950/40 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-400">
                <Receipt className="w-3.5 h-3.5" />
                <span>Sovereign Cross-Module Mesh (Rule 09)</span>
              </div>
              {invoiceNumber ? (
                <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  <span>Invoice Synced</span>
                </span>
              ) : (
                <span className="text-[10px] text-neutral-400 font-mono">
                  Pending Invoice
                </span>
              )}
            </div>
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
              When this deal closes successfully, instantly generate an official Books GST invoice prefilled with contact details and ₹{Number(amount).toLocaleString('en-IN')}.
            </p>
            {!invoiceNumber && (
              <button
                type="button"
                disabled={isConverting || amount <= 0}
                onClick={handleConvertToInvoice}
                className="w-full mt-1 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors text-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isConverting ? 'Generating Books Invoice...' : 'Mark Won & Convert to Books Invoice'}</span>
              </button>
            )}
          </div>

          {/* Form Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setEditingDeal(null)}
              className="px-3.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-1.5 rounded-lg bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
