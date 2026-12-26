'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { X, Sparkles } from 'lucide-react';

interface VisionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VisionModal({ isOpen, onClose }: VisionModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const topCloseRef = useRef<HTMLButtonElement>(null);
  const bottomCloseRef = useRef<HTMLButtonElement>(null);
  const closeCallback = useRef(onClose);

  useEffect(() => {
    closeCallback.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const first = topCloseRef.current;
    const last = bottomCloseRef.current;
    if (!isOpen || !dialog || !first || !last) return;

    const opener = document.activeElement;
    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeCallback.current();
      } else if (event.key === 'Tab') {
        // The document has two close controls. A click on static content can
        // leave focus on body, so recover that case as well as wrapping.
        const active = document.activeElement;
        if (!dialog.contains(active) ||
            (event.shiftKey && active === first) ||
            (!event.shiftKey && active === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialog.contains(event.target)) {
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn);
    first.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn);
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Vision Statement" ref={dialogRef} className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-background/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl rounded-2xl bg-gradient-to-b from-surface to-background border border-line-strong p-6 sm:p-8 shadow-2xl text-foreground max-h-[90vh] overflow-y-auto overscroll-contain"
      >
        <div className="flex items-center justify-between pb-4 border-b border-line">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Nasven Vision &amp; Founding Ethos</h3>
              <p className="text-xs text-muted">
                A registered unit of <span className="sm:whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            ref={topCloseRef}
            aria-label="Close vision statement"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-line transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-6 space-y-6 text-sm text-text-soft leading-relaxed font-normal">
          {/* Sanskrit Roots Breakdown */}
          <div className="p-5 rounded-xl bg-background/70 border border-line space-y-3">
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">The Etymological Matrix</div>
            <p>
              The name <strong>Nasven</strong> is formulated from two profound Sanskrit roots:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 rounded-lg bg-surface border border-line">
                <span className="text-cyan-400 font-bold font-serif text-lg">&lsquo;Nas&rsquo; (नस्)</span>
                <p className="text-xs text-text-soft mt-1">
                  Denotes &quot;Ours&quot;, &quot;Collective&quot;, and &quot;Community-wide commonwealth&quot;. It establishes our commitment to creating democratic, accessible, and resilient digital utilities.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-surface border border-line">
                <span className="text-indigo-400 font-bold font-serif text-lg">&lsquo;Ven&rsquo; (वेन्)</span>
                <p className="text-xs text-text-soft mt-1">
                  Denotes &quot;Visionary&quot;, &quot;The Seer&quot; (Drashta), or one who discerns truth beyond immediate appearances. It encapsulates our technical foresight.
                </p>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-base font-bold text-foreground mb-2">Our Research & Product Objective</h4>
            <p>
              Under the philosophy of <em>&ldquo;Building Digital Futures through Innovation, Intellect, and Timeless Insight,&rdquo;</em> NASVEN pursues original AI and deep technology research, engineering and product development. Vedic Science and Indian Knowledge Systems, including Paninian linguistics and classical astronomical mathematics, remain a continuing original research pillar. We aim to build portable, self-reliant platforms while evaluating research hypotheses and technological results on their own evidence.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/30">
            <div className="text-xs font-mono text-cyan-400 uppercase mb-1">Corporate Mandate &amp; Governance</div>
            <p className="text-foreground font-medium">
              &quot;Nasven is the official technology brand and registered unit of{' '}
              <span className="sm:whitespace-nowrap font-bold text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>.&quot;
            </p>
            <p className="text-xs text-text-soft mt-1.5">
              Our governance emphasises human oversight, responsible engineering, portable infrastructure, transparent evidence, and respect for the cultural and educational work of our initiatives.
            </p>
          </div>

          <div>
            <h4 className="text-base font-bold text-foreground mb-2">Research and Product Direction</h4>
            <ul className="space-y-2 text-xs sm:text-sm list-disc pl-5 text-text-soft">
              <li>Research and evaluate AI methods, human-AI collaboration, and original software engineering.</li>
              <li>Continue source-grounded research in Vedic Science, including classical astronomical computation and Paninian language systems.</li>
              <li>Develop prototypes into practical products with reproducible tests, documented limits and responsible release gates.</li>
              <li>Improve portability and privacy-aware infrastructure without claiming all future capabilities are shipped.</li>
            </ul>
          </div>
        </div>

        <div className="pt-4 border-t border-line flex justify-end">
          <button
            type="button"
            ref={bottomCloseRef}
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-line hover:bg-line-strong text-foreground text-xs font-semibold transition-colors"
          >
            Close Document
          </button>
        </div>
      </motion.div>
    </div>
  );
}
