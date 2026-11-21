'use client';

import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Plus,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Receipt,
  FileCheck,
  X,
  Loader2,
} from 'lucide-react';
import {
  PortalRequestsApi,
  ClientPayment,
  ClientQuote,
} from '../lib/portal-requests-api';

function formatRupees(paise: number) {
  return '₹' + (paise / 100).toLocaleString('en-IN');
}

export function PortalPaymentsView({
  token,
  selectedQuote,
  onClearSelectedQuote,
}: {
  token: string;
  selectedQuote?: ClientQuote | null;
  onClearSelectedQuote?: () => void;
}) {
  const [payments, setPayments] = useState<ClientPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPayModalOpen, setIsPayModalOpen] = useState(Boolean(selectedQuote));
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    quoteId: selectedQuote?.id || '',
    paymentMethod: 'UPI',
    paymentReference: '',
    notes: '',
  });

  const loadPayments = async () => {
    setLoading(true);
    const data = await PortalRequestsApi.listPayments(token);
    setPayments(data);
    setLoading(false);
  };

  useEffect(() => {
    loadPayments();
  }, [token]);

  useEffect(() => {
    if (selectedQuote) {
      setFormData((prev) => ({ ...prev, quoteId: selectedQuote.id }));
      setIsPayModalOpen(true);
    }
  }, [selectedQuote]);

  const handleCloseModal = () => {
    setIsPayModalOpen(false);
    if (onClearSelectedQuote) onClearSelectedQuote();
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.quoteId.trim()) return;
    setSubmitting(true);
    const res = await PortalRequestsApi.submitPayment(token, formData.quoteId, {
      paymentMethod: formData.paymentMethod,
      paymentReference: formData.paymentReference,
      notes: formData.notes,
    });
    setSubmitting(false);
    if (res.ok) {
      handleCloseModal();
      setFormData({ quoteId: '', paymentMethod: 'UPI', paymentReference: '', notes: '' });
      loadPayments();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            आधिकारिक रसीदें एवं भुगतान ट्रैकिंग
          </span>
          <h2 className="text-xl font-bold text-slate-100 mt-1 font-serif">भुगतान एवं रसीदें (Payments & Invoices)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            स्वीकृत कोटेशन का UTR / संदर्भ क्रमांक दर्ज करें। सत्यापन के उपरांत आधिकारिक डिजिटल रसीद जारी की जाती है।
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">भुगतान अभिलेख लोड हो रहे हैं...</div>
      ) : payments.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-12 text-center space-y-3">
          <Receipt className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400">अभी कोई भुगतान अभिलेख उपलब्ध नहीं है। कोटेशन स्वीकार करने के उपरांत भुगतान दर्ज करें।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {payments.map((p) => (
            <div key={p.id} className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold font-mono text-emerald-400">
                    {formatRupees(p.totalPaise)}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                    {p.paymentMethod}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      p.status === 'VERIFIED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : p.status === 'REJECTED'
                        ? 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {p.status === 'VERIFIED' ? 'सत्यापित (Verified)' : p.status === 'REJECTED' ? 'अस्वीकृत' : 'सत्यापनाधीन (Pending)'}
                  </span>
                </div>
                {p.paymentReference && (
                  <p className="text-xs text-slate-400 font-mono">
                    संदर्भ / UTR: <span className="text-slate-200">{p.paymentReference}</span>
                  </p>
                )}
                {p.receiptNumber && (
                  <p className="text-xs text-emerald-400 font-mono flex items-center gap-1">
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>रसीद क्रमांक: {p.receiptNumber}</span>
                  </p>
                )}
              </div>

              <div className="text-right text-xs text-slate-400 font-mono">
                <div>भुगतान: {p.paidAt?.slice(0, 10)}</div>
                {p.verifiedAt && <div className="text-emerald-500/80 text-[10px]">सत्यापित: {p.verifiedAt.slice(0, 10)}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit Payment Modal */}
      {isPayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                <span>भुगतान संदर्भ दर्ज करें (Submit Payment Reference)</span>
              </h3>
              <button onClick={handleCloseModal} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitPayment} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400">कोटेशन ID (Quote ID) *</label>
                <input
                  type="text"
                  required
                  value={formData.quoteId}
                  onChange={(e) => setFormData({ ...formData, quoteId: e.target.value })}
                  placeholder="कोटेशन UUID दर्ज करें"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400">भुगतान माध्यम (Payment Method)</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                >
                  <option value="UPI">UPI (Google Pay / PhonePe / BHIM)</option>
                  <option value="BANK_TRANSFER">बैंक अंतरण (NEFT / RTGS / IMPS)</option>
                  <option value="RAZORPAY">Razorpay Gateway</option>
                  <option value="CASH">नकद / प्रत्यक्ष (Offline)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">UTR / लेन-देन संदर्भ क्रमांक *</label>
                <input
                  type="text"
                  required
                  value={formData.paymentReference}
                  onChange={(e) => setFormData({ ...formData, paymentReference: e.target.value })}
                  placeholder="उदा. 432109876543 या UTR नंबर"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100 font-mono"
                />
              </div>
              <div>
                <label className="text-slate-400">अतिरिक्त टिप्पणी (Optional Notes)</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="उदा. HDFC बैंक खाते से भुगतान किया"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                >
                  {submitting ? 'दर्ज हो रहा...' : 'भुगतान दर्ज करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
