'use client';

import React, { useState } from 'react';
import {
  FileText,
  Plus,
  Pin,
  Trash2,
  Copy,
  Check,
  Search,
  BookOpen,
  Tag,
  Sparkles,
} from 'lucide-react';

interface Note {
  id: string;
  title: string;
  courseTag: string;
  content: string;
  updatedAt: string;
  isPinned: boolean;
}

const INITIAL_NOTES: Note[] = [
  {
    id: 'n1',
    title: 'सूर्य सिद्धान्त: अयनांश एवं भचक्र पर मुख्य सूत्र',
    courseTag: 'वैदिक खगोल शास्त्र',
    content: `1. अयनांश का वार्षिक मान 54 विकला (Arcseconds) माना गया है।
2. विषुवत् वृत्त और क्रान्तिवृत्त के सम्पात को सायन मेष कहते हैं।
3. अयन चलन की गति दोलायमान (Oscillatory/Trepidation) मानी गई है।
4. 27 नक्षत्रों में प्रत्येक नक्षत्र का विस्तार 13° 20' (800 कला) होता है।`,
    updatedAt: '24 Oct 2026',
    isPinned: true,
  },
  {
    id: 'n2',
    title: 'पाणिनि व्याकरण: प्रत्याहार सिद्धि के मूलभूत नियम',
    courseTag: 'संस्कृत व्याकरण',
    content: `सूत्र: आदिरन्त्येन सहेता।
- अन्त्य इत् वर्ण के साथ आदि वर्ण मिलकर मध्य के सभी वर्णों और अपना बोध कराता है।
- अक् प्रत्याहार: अ, इ, उ, ऋ, ऌ।
- अच् प्रत्याहार: सम्पूर्ण स्वर वर्ण।
- हल् प्रत्याहार: सम्पूर्ण व्यंजन वर्ण।`,
    updatedAt: '22 Oct 2026',
    isPinned: false,
  },
  {
    id: 'n3',
    title: 'माण्डूक्योपनिषद्: जाग्रत, स्वप्न, सुषुप्ति और ओंकार',
    courseTag: 'उपनिषद् दर्शन',
    content: `अ-कार = जाग्रत अवस्था (वैश्वानर) - 19 मुख, स्थूल भोगी।
उ-कार = स्वप्न अवस्था (तैजस) - अन्तःप्रज्ञ, सूक्ष्म भोगी।
म-कार = सुषुप्ति अवस्था (प्राज्ञ) - आनन्दभोगी, एकीभूत।
अमात्र = तुरीय (शान्त, शिव, अद्वैत)।`,
    updatedAt: '19 Oct 2026',
    isPinned: false,
  },
];

export const NotesVaultView: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>(INITIAL_NOTES);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string>(INITIAL_NOTES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New Note Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTag, setNewTag] = useState('वैदिक खगोल शास्त्र');
  const [newContent, setNewContent] = useState('');

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleTogglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n))
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (activeNoteId === id && notes.length > 1) {
      setActiveNoteId(notes.find((n) => n.id !== id)?.id || '');
    }
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const created: Note = {
      id: `n_${Date.now()}`,
      title: newTitle,
      courseTag: newTag,
      content: newContent,
      updatedAt: 'आज',
      isPinned: false,
    };

    setNotes([created, ...notes]);
    setActiveNoteId(created.id);
    setShowNewModal(false);
    setNewTitle('');
    setNewContent('');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-amber-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            स्वाध्याय डिजिटल पत्रिका
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            ज्ञान पत्रिका एवं व्यक्तिगत नोट्स
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            व्याख्यानों के मुख्य सूत्र, श्लोक, और व्यक्तिगत मनन का सुरक्षित संग्रह
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="mt-4 sm:mt-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-semibold text-xs flex items-center space-x-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>नवीन टिप्पणी लिखें</span>
        </button>
      </div>

      {/* Grid: Notes List Left, Active Note Editor Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Notes List */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="नोट्स में खोजें..."
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/40"
            />
          </div>

          <div className="space-y-2.5 max-h-[580px] overflow-y-auto">
            {filteredNotes.map((note) => {
              const isSelected = activeNote?.id === note.id;
              return (
                <div
                  key={note.id}
                  onClick={() => setActiveNoteId(note.id)}
                  className={`p-4 rounded-xl border text-xs cursor-pointer transition space-y-2 ${
                    isSelected
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-200'
                      : 'border-slate-800 hover:border-slate-700 bg-slate-900/60 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                      {note.courseTag}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePin(note.id);
                      }}
                      className={`p-1 rounded hover:text-amber-400 transition ${
                        note.isPinned ? 'text-amber-400' : 'text-slate-600'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h4 className="font-semibold text-slate-100 line-clamp-1">{note.title}</h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{note.content}</p>
                  <div className="text-[10px] text-slate-500 font-mono">{note.updatedAt}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Active Note Reader & Editor */}
        {activeNote ? (
          <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {activeNote.courseTag}
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    अन्तिम संशोधन: {activeNote.updatedAt}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleCopy(activeNote.content, activeNote.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center space-x-1 cursor-pointer"
                  >
                    {copiedId === activeNote.id ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>कॉपी</span>
                  </button>
                  <button
                    onClick={() => handleDeleteNote(activeNote.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 text-xs transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h2 className="text-xl font-bold text-slate-100 font-serif">{activeNote.title}</h2>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs sm:text-sm text-slate-200 leading-relaxed font-mono whitespace-pre-line min-h-[300px]">
                {activeNote.content}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>स्थान: निजी एन्क्रिप्टेड स्वाध्याय वॉल्ट (Zoho Catalyst FileStore)</span>
              <span>DPDP Compliance • Indian Data Center</span>
            </div>
          </div>
        ) : (
          <div className="lg:col-span-2 p-12 text-center text-slate-500">
            कोई टिप्पणी चयनित नहीं है।
          </div>
        )}
      </div>

      {/* New Note Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>नवीन स्वाध्याय टिप्पणी सहेजें</span>
            </h3>

            <form onSubmit={handleCreateNote} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  विषय / पाठ्यक्रम
                </label>
                <select
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="वैदिक खगोल शास्त्र">वैदिक खगोल शास्त्र</option>
                  <option value="संस्कृत व्याकरण">संस्कृत व्याकरण</option>
                  <option value="उपनिषद् दर्शन">उपनिषद् दर्शन</option>
                  <option value="वैदिक गणित">वैदिक गणित</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  शीर्षक (Title)
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="उदा. सूर्य सिद्धान्त अयनांश वेध सूत्र"
                  className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  सामग्री / श्लोक / विचार
                </label>
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="यहाँ अपने नोट्स लिखें..."
                  className="w-full h-36 py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 resize-none font-mono"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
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
      )}
    </div>
  );
};
