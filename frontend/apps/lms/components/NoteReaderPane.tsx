'use client';

import React from 'react';
import { Copy, Check, Trash2 } from 'lucide-react';

interface Note {
  id: string;
  title: string;
  courseTag: string;
  content: string;
  updatedAt: string;
  isPinned: boolean;
}

interface NoteReaderPaneProps {
  note: Note;
  copiedId: string | null;
  onCopy: (content: string, id: string) => void;
  onDelete: (id: string) => void;
}

/** चयनित टिप्पणी का पाठक (reader pane) */
export function NoteReaderPane({ note, copiedId, onCopy, onDelete }: NoteReaderPaneProps) {
  return (
    <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              {note.courseTag}
            </span>
            <span className="text-xs text-slate-500 font-mono">अन्तिम संशोधन: {note.updatedAt}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => onCopy(note.content, note.id)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center space-x-1 cursor-pointer"
            >
              {copiedId === note.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>कॉपी</span>
            </button>
            <button
              onClick={() => onDelete(note.id)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 text-xs transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-100 font-serif">{note.title}</h2>

        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed font-mono whitespace-pre-line min-h-[300px]">
          {note.content}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
        <span>स्थान: निजी स्वाध्याय वॉल्ट (NASVEN Sovereign VPS)</span>
        <span>DPDP Compliance • Indian Data Center</span>
      </div>
    </div>
  );
}