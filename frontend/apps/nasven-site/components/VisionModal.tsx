'use client';

import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Sparkles, BookOpen, Compass, ShieldCheck, ArrowRight, Heart } from 'lucide-react';

interface VisionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VisionModal({ isOpen, onClose }: VisionModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Vision Statement" className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-background/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl rounded-2xl bg-gradient-to-b from-slate-900 to-background border border-slate-750 p-6 sm:p-8 shadow-2xl text-slate-100 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Nasven Vision &amp; Founding Ethos</h3>
              <p className="text-xs text-slate-400">
                A registered unit of <span className="sm:sm:whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-foreground hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-6 space-y-6 text-sm text-slate-300 leading-relaxed font-normal">
          {/* Sanskrit Roots Breakdown */}
          <div className="p-5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">The Etymological Matrix</div>
            <p>
              The name <strong>Nasven</strong> is formulated from two profound Sanskrit roots:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-850">
                <span className="text-cyan-400 font-bold font-serif text-lg">&lsquo;Nas&rsquo; (नस्)</span>
                <p className="text-xs text-slate-300 mt-1">
                  Denotes &quot;Ours&quot;, &quot;Collective&quot;, and &quot;Community-wide commonwealth&quot;. It establishes our commitment to creating democratic, accessible, and resilient digital utilities.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-850">
                <span className="text-indigo-400 font-bold font-serif text-lg">&lsquo;Ven&rsquo; (वेन्)</span>
                <p className="text-xs text-slate-300 mt-1">
                  Denotes &quot;Visionary&quot;, &quot;The Seer&quot; (Drashta), or one who discerns truth beyond immediate appearances. It encapsulates our technical foresight.
                </p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-base font-bold text-foreground mb-2">Our Grand Computing Objective</h4>
            <p>
              Under the philosophy of <em>&ldquo;Building Digital Futures through Innovation, Intellect, and Timeless Insight,&rdquo;</em> Nasven synthesizes ancient Bharatiya computational knowledge—such as Paninian formal linguistics and Surya Siddhantic astronomical mathematics—with resilient, distributed serverless execution fabrics. We build self-reliant digital platforms independent of restrictive third-party monopolies.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/30">
            <div className="text-xs font-mono text-cyan-400 uppercase mb-1">Corporate Mandate &amp; Governance</div>
            <p className="text-foreground font-medium">
              &quot;Nasven is the official technology brand and registered unit of{' '}
              <span className="sm:whitespace-nowrap font-bold text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>.&quot;
            </p>
            <p className="text-xs text-slate-300 mt-1.5">
              Operating under sovereign technological standards and the ethical integrity framework of the Dushṭ Sanhār initiative, delivering trusted, anti-fraud digital solutions across education, communications, and cloud.
            </p>
          </div>

          <div>
            <h4 className="text-base font-bold text-foreground mb-2">Strategic Roadmap 2026-2030</h4>
            <ul className="space-y-2 text-xs sm:text-sm list-disc pl-5 text-slate-300">
              <li>Expansion of Paninian AST computational engines and educational frameworks following the &ldquo;45 Days Sanskrit Grammar&rdquo; pedagogy.</li>
              <li>Scaling the Nava-Astro mathematical AI SDK for high-precision astronomical coordinate calculations.</li>
              <li>Unified communications: WebRTC calling, automated IVR, and WhatsApp Business integration.</li>
              <li>Edge-delivered frontends with a sovereign backend on our own VPS, and privacy by design (least-data processing).</li>
              <li>Universal Nasven SSO token federation across educational institutions and enterprise partners.</li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-foreground text-xs font-semibold transition-colors"
          >
            Close Document
          </button>
        </div>
      </motion.div>
    </div>
  );
}
