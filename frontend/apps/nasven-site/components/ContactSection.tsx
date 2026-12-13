'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Send, 
  CheckCircle2, 
  Mail, 
  MapPin, 
  Building2, 
  ShieldCheck, 
  ArrowRight,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { PUBLIC_API, apiErrorMessage } from '@/lib/public-api';
import { ENTITY } from '@/components/legalContent';

export function ContactSection() {
  const [status, setStatus] = useState<'idle' | 'submitting' | 'submitted' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    organization: '',
    category: 'Educational Platforms',
    message: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) return;
    setStatus('submitting');
    setErrorMsg('');
    try {
      const res = await fetch(PUBLIC_API.inquiry, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          organization: formData.organization.trim(),
          subject: formData.category,
          message: formData.message
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(apiErrorMessage(data, 'Unable to transmit inquiry.'));
      setStatus('submitted');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to transmit inquiry.');
      setStatus('error');
    }
  };

  return (
    <section 
      id="contact" 
      className="py-24 sm:py-32 relative bg-[#060911] border-t border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          
          {/* Left Info Column (5 cols) */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-950/20 text-xs font-mono text-cyan-300 uppercase tracking-widest mb-4">
              <Building2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Enterprise Inquiries</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Connect with{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">
                Nasven
              </span>
            </h2>

            <p className="mt-4 text-slate-300 text-sm sm:text-base leading-relaxed font-normal">
              Whether you are an institution seeking next-generation educational infrastructure, an enterprise requiring custom edge computing APIs, or a researcher in computational Sanskrit linguistics, we welcome your collaboration.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                <div className="p-2.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-400 font-mono">Nasven Ecosystem &amp; Platform Inquiries</div>
                  <a href="mailto:info@nasven.com" className="text-sm font-semibold text-white hover:text-cyan-300 transition-colors">
                    info@nasven.com
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3.5 p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/30">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-slate-400 font-mono">Corporate Parent &amp; Legal Governance</div>
                  <div className="flex items-baseline justify-between flex-wrap gap-1">
                    <span className="text-sm font-semibold text-cyan-300">
                      <span className="whitespace-nowrap font-bold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                    </span>
                    <a href="mailto:info@navasanganakah.com" className="text-xs font-mono text-cyan-400 hover:text-cyan-300 transition-colors">
                      info@navasanganakah.com
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
                <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-mono">Registered Office</div>
                  <div className="text-sm text-slate-200">{ENTITY.registeredOffice}</div>
                </div>
              </div>
            </div>

            <div className="mt-8 p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/30 text-xs text-slate-300 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
              <span>Inquiries are transmitted over TLS to our official systems and answered by the Nasven team, usually within one working day.</span>
            </div>
          </div>

          {/* Right Form Column (7 cols) */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-gradient-to-b from-slate-900 to-[#080d19] border border-slate-800 p-6 sm:p-10 shadow-xl">
              {status === 'submitted' ? (
                <div className="text-center py-12">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-white">Inquiry Transmitted Successfully</h3>
                  <p className="mt-2 text-sm text-slate-300 max-w-md mx-auto">
                    Thank you for reaching out to Nasven. An executive team member from <span className="whitespace-nowrap font-semibold text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span> will follow up shortly at {formData.email}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStatus('idle');
                      setErrorMsg('');
                      setFormData({ name: '', email: '', organization: '', category: 'Educational Platforms', message: '' });
                    }}
                    className="mt-6 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white transition-all cursor-pointer"
                  >
                    Send Another Dispatch
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="border-b border-slate-800 pb-4 mb-4">
                    <h3 className="text-lg font-bold text-white">Initiate Enterprise Inquiry</h3>
                    <p className="text-xs text-slate-400">Direct transmission to the Nasven Ecosystem Architecture Office.</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="inquiry-name" className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                        Full Name / Organization *
                      </label>
                      <input
                        id="inquiry-name"
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g., Dr. Ananya Sharma"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white placeholder-slate-500 outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label htmlFor="inquiry-email" className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                        Enterprise Email *
                      </label>
                      <input
                        id="inquiry-email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="name@organization.com"
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white placeholder-slate-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="inquiry-org" className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                      Organization (optional)
                    </label>
                    <input
                      id="inquiry-org"
                      type="text"
                      value={formData.organization}
                      onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                      placeholder="Institution or company name"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white placeholder-slate-500 outline-none transition-all"
                    />
                  </div>

                  <div>
                    <label htmlFor="inquiry-category" className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                      Inquiry Focus Area
                    </label>
                    <select
                      id="inquiry-category"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white outline-none transition-all"
                    >
                      <option value="Educational Platforms">Educational Platforms (LMS &amp; Sanskrit Computing)</option>
                      <option value="Cloud Infrastructure">Cloud Infrastructure &amp; Edge APIs</option>
                      <option value="Real-time Social">Real-time Social Platforms &amp; Calling</option>
                      <option value="AI & Automation">AI &amp; Automation Solutions</option>
                      <option value="Corporate Investment & Governance">Corporate Investment &amp; Governance</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="inquiry-message" className="block text-xs font-mono text-slate-300 mb-1.5 uppercase">
                      Inquiry Details
                    </label>
                    <textarea
                      id="inquiry-message"
                      rows={4}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Outline your prospective integration or strategic requirement..."
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-sm text-white placeholder-slate-500 outline-none transition-all resize-none"
                    />
                  </div>

                  {status === 'error' && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <button
                    id="submit-inquiry-btn"
                    type="submit"
                    disabled={status === 'submitting'}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {status === 'submitting' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Transmitting…</span>
                      </>
                    ) : (
                      <>
                        <span>Transmit Secure Inquiry</span>
                        <Send className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-center text-[11px] text-slate-500">
                    By submitting, you agree to our{' '}
                    <a href="/legal/privacy" className="text-cyan-400 underline-offset-2 hover:underline">Privacy Policy</a>.
                  </p>

                  <div className="text-center pt-2">
                    <span className="text-[11px] text-slate-400 font-mono">
                      Authorized by <span className="whitespace-nowrap text-cyan-400 font-semibold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                    </span>
                  </div>
                </form>
              )}
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}