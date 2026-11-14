'use client';

import React from 'react';
import { motion } from 'motion/react';
import { X, FileText, AlertTriangle } from 'lucide-react';
import { getLegalDocument, LEGAL_DRAFT_NOTICE, GRIEVANCE } from './legalContent';

interface LegalModalProps {
  type: string | null;
  onClose: () => void;
}

/**
 * Renders the actual legal document for the requested type.
 * Previously every footer link showed the same marketing prose — that is not
 * a policy. Content now lives in legalContent.ts, one document per title.
 */
export function LegalModal({ type, onClose }: LegalModalProps) {
  const doc = getLegalDocument(type);
  if (!doc) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-2xl rounded-2xl bg-gradient-to-b from-slate-900 to-[#070b14] border border-slate-750 p-6 sm:p-8 shadow-2xl text-slate-100 max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">{doc.title}</h3>
              <p className="text-xs text-slate-400">{doc.summary}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] sm:text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{LEGAL_DRAFT_NOTICE}</span>
        </div>

        <div className="py-5 space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          {doc.sections.map((section) => (
            <div key={section.heading}>
              <h4 className="text-sm font-bold text-white">{section.heading}</h4>
              {section.body.map((paragraph, i) => (
                <p key={i} className="mt-1.5">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[11px] text-slate-400">
          <span>
            Effective: {doc.effective} · {GRIEVANCE.role}: {GRIEVANCE.email}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
}
