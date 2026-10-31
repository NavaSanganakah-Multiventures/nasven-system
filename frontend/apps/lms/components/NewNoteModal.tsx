'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';

interface NewNoteModalProps {
  newTag: string;
  newTitle: string;
  newContent: string;
  onTag: (v: string) => void;
  onTitle: (v: string) => void;
  onContent: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

/** नवीन स्वाध्याय टिप्पणी सहेजने का मोडल */
export function NewNoteModal({
  newTag,
  newTitle,
  newContent,
  onTag,
  onTitle,
  onContent,
  onSubmit,
  onClose,
}: NewNoteModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
        <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>नवीन स्वाध्याय टिप्पणी सहेजें</span>
        </h3>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">विषय / पाठ्यक्रम</label>
            <select
              value={newTag}
              onChange={(e) => onTag(e.target.value)}
              className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
            >
              <option value="वैदिक खगोल शास्त्र">वैदिक खगोल शास्त्र</option>
              <option value="संस्कृत व्याकरण">संस्कृत व्याकरण</option>
              <option value="उपनिषद् दर्शन">उपनिषद् दर्शन</option>
              <option value="वैदिक गणित">वैदिक गणित</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">शीर्षक (Title)</label>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => onTitle(e.target.value)}
              placeholder="उदा. सूर्य सिद्धान्त अयनांश वेध सूत्र"
              className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">सामग्री / श्लोक / विचार</label>
            <textarea
              value={newContent}
              onChange={(e) => onContent(e.target.value)}
              placeholder="यहाँ अपने नोट्स लिखें..."
              className="w-full h-36 py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 resize-none font-mono"
              required
            />
          </div>

          <div className="flex justify-end space-x-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
            >
              सुरक्षित करें (Save)
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}