'use client';

import React from 'react';
import { motion } from 'motion/react';
import { X, ShieldCheck, FileText, Lock } from 'lucide-react';

interface LegalModalProps {
  type: string | null;
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  if (!type) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl rounded-2xl bg-gradient-to-b from-slate-900 to-[#070b14] border border-slate-750 p-6 sm:p-8 shadow-2xl text-slate-100 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">{type}</h3>
              <p className="text-xs text-slate-400">
                Official Charter of <span className="whitespace-nowrap font-medium text-cyan-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-6 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-850">
            <span className="font-semibold text-white">Entity Disclosure:</span> Nasven represents the premier computing, educational, and cloud ecosystem operated under the registered legal entity{' '}
            <span className="whitespace-nowrap font-bold text-cyan-400">NavaSanganakah Multiventures (OPC) Private Limited</span> (CIN: U62011MP2026OPC087708).
          </div>

          <h4 className="text-sm font-bold text-white pt-2">1. Data Privacy &amp; Edge Processing</h4>
          <p>
            All telemetry, educational analytics, and real-time social messages are handled in accordance with sovereign cryptographic privacy principles. Personal identity markers are never monetized, traded, or shared with third-party tracking brokers.
          </p>

          <h4 className="text-sm font-bold text-white pt-2">2. Single Sign-On (SSO) Security</h4>
          <p>
            Authentication via the Nasven SSO portal generates ephemeral, hardware-grade JWT tokens validated at the edge. Sessions expire automatically and revoke instant authorization across all 4 central hub platforms upon manual sign-out.
          </p>

          <h4 className="text-sm font-bold text-white pt-2">3. Intellectual Property &amp; Linguistic Engines</h4>
          <p>
            Algorithmic parsing models, computational Sanskrit grammars, and serverless edge runtimes developed by Nasven are the intellectual property of{' '}
            <span className="whitespace-nowrap font-bold text-cyan-400">NavaSanganakah Multiventures (OPC) Private Limited</span>.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-800 flex justify-between items-center text-xs text-slate-400">
          <span>Last revised: September 2026</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors"
          >
            Acknowledge
          </button>
        </div>
      </motion.div>
    </div>
  );
}
