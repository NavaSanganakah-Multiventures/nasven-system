'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  CheckCircle2,
  Clock,
  Sparkles,
  Lock,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  X,
  Loader2,
} from 'lucide-react';
import {
  PortalRequestsApi,
  ClientRequest,
  ClientQuote,
} from '../lib/portal-requests-api';

function formatRupees(paise: number) {
  return '₹' + (paise / 100).toLocaleString('en-IN');
}

export function PortalRequestsQuotesView({
  token,
  projectId,
  onPayQuote,
}: {
  token: string;
  projectId?: string | null;
  onPayQuote?: (quote: ClientQuote) => void;
}) {
  const [requests, setRequests] = useState<ClientRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [acceptingQuoteId, setAcceptingQuoteId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'NEW_FEATURE',
    priority: 'NORMAL',
  });

  const loadRequests = async () => {
    setLoading(true);
    const data = await PortalRequestsApi.listRequests(token);
    setRequests(data);
    setLoading(false);
  };

  useEffect(() => {
    loadRequests();
  }, [token]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    setSubmitting(true);
    const res = await PortalRequestsApi.createRequest(token, {
      ...formData,
      projectId: projectId || undefined,
    });
    setSubmitting(false);
    if (res.ok) {
      setIsNewModalOpen(false);
      setFormData({ title: '', description: '', category: 'NEW_FEATURE', priority: 'NORMAL' });
      loadRequests();
    }
  };

  const handleAcceptQuote = async (requestId: string, quoteId: string) => {
    if (!confirm('क्या आप यह कोटेशन स्वीकार करना चाहते हैं? स्वीकार करते ही मूल्य लॉक हो जाएगा।')) return;
    setAcceptingQuoteId(quoteId);
    const res = await PortalRequestsApi.acceptQuote(token, requestId, quoteId);
    setAcceptingQuoteId(null);
    if (res.ok) {
      loadRequests();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-amber-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            कस्टम अनुरोध एवं कोटेशन (Price Lock)
          </span>
          <h2 className="text-xl font-bold text-slate-100 mt-1 font-serif">अनुरोध एवं मूल्य-उद्धरण (Requests & Quotes)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            नई कार्यक्षमता या परिवर्तन का अनुरोध करें। हमारे द्वारा दिया गया कोटेशन स्वीकार करते ही मूल्य अपरिवर्तनीय रूप से लॉक हो जाता है।
          </p>
        </div>
        <button
          onClick={() => setIsNewModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>नया अनुरोध दर्ज करें</span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-500">अनुरोध एवं कोटेशन लोड हो रहे हैं...</div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1021] p-12 text-center space-y-3">
          <FileText className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400">अभी कोई खुला अनुरोध नहीं है। नया फ़ीचर या बदलाव जोड़ने के लिए अनुरोध दर्ज करें।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {requests.map((req) => (
            <div key={req.id} className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/80 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-100">{req.title}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-800 text-slate-300">
                      {req.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      req.status === 'ACCEPTED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                      req.status === 'QUOTED' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' :
                      'bg-slate-800 text-slate-400'
                    }`}>
                      {req.status}
                    </span>
                  </div>
                  {req.description && <p className="text-xs text-slate-400 mt-1">{req.description}</p>}
                </div>
                <span className="text-[11px] text-slate-500 font-mono">{req.createdAt?.slice(0, 10)}</span>
              </div>

              {/* Quotes Section */}
              {req.quotes && req.quotes.length > 0 && (
                <div className="space-y-2 pt-1">
                  <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>उपलब्ध कोटेशन (Quotes)</span>
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {req.quotes.map((q) => (
                      <div
                        key={q.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between ${
                          q.status === 'ACCEPTED'
                            ? 'bg-emerald-500/5 border-emerald-500/40'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between">
                            <span className="text-lg font-bold font-mono text-amber-400">
                              {formatRupees(q.totalPaise)}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              (मूल: {formatRupees(q.amountPaise)} + {q.gstPercent}% GST)
                            </span>
                          </div>
                          {q.terms && <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">{q.terms}</p>}
                          {q.validUntil && (
                            <p className="text-[10px] text-slate-500 font-mono mt-1">
                              वैधता: {q.validUntil} तक
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                          {q.status === 'ACCEPTED' ? (
                            <div className="flex items-center gap-2 w-full justify-between">
                              <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                                <Lock className="w-3.5 h-3.5" />
                                <span>स्वीकृत एवं मूल्य लॉक</span>
                              </span>
                              {onPayQuote && (
                                <button
                                  onClick={() => onPayQuote(q)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>भुगतान करें</span>
                                </button>
                              )}
                            </div>
                          ) : q.status === 'SENT' ? (
                            <button
                              onClick={() => handleAcceptQuote(req.id, q.id)}
                              disabled={acceptingQuoteId === q.id}
                              className="w-full px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              {acceptingQuoteId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>कोटेशन स्वीकार करें (Lock Price)</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-500 uppercase">{q.status}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* New Request Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <span>नया कार्य अनुरोध (New Work Request)</span>
              </h3>
              <button onClick={() => setIsNewModalOpen(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRequest} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400">अनुरोध शीर्षक (Title) *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="उदा. WhatsApp ऑटोमेशन या पेमेंट गेटवे एकीकरण"
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400">श्रेणी (Category)</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as any })}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                  >
                    <option value="NEW_FEATURE">नई कार्यक्षमता (New Feature)</option>
                    <option value="CHANGE">परिवर्तन (Change / Mod)</option>
                    <option value="ADDON">अतिरिक्त सेवा (Addon)</option>
                    <option value="SUPPORT">समर्थन (Support)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-400">प्राथमिकता (Priority)</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                    className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                  >
                    <option value="LOW">सामान्य (Low)</option>
                    <option value="NORMAL">मध्यम (Normal)</option>
                    <option value="HIGH">उच्च (High)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-slate-400">विस्तृत विवरण (Description)</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="अनुरोध का पूर्ण विवरण लिखें..."
                  className="w-full mt-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                >
                  {submitting ? 'दर्ज हो रहा...' : 'अनुरोध दर्ज करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
