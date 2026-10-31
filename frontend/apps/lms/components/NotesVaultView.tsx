'use client';

import React, { useEffect, useState } from 'react';
import { FileText, Plus, Pin, Search, BookOpen, Tag } from 'lucide-react';
import { lmsAPI } from '@/lib/api';
import { NewNoteModal } from '@/components/NewNoteModal';
import { NoteReaderPane } from '@/components/NoteReaderPane';

interface Note {
  id: string;
  title: string;
  courseTag: string;
  content: string;
  updatedAt: string;
  isPinned: boolean;
}

export const NotesVaultView: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeNoteId, setActiveNoteId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTag, setNewTag] = useState('वैदिक खगोल शास्त्र');
  const [newContent, setNewContent] = useState('');

  // Real notes from the sovereign backend (no mock content)
  useEffect(() => {
    let ignore = false;
    (async () => {
      const res = await lmsAPI.getNotes();
      if (ignore) return;
      if (res.success && Array.isArray(res.data?.notes)) {
        const mapped: Note[] = res.data.notes.map((n: any) => ({
          id: String(n.note_id ?? n.id ?? ''),
          title: n.title || 'अशीर्षक टिप्पणी',
          courseTag: n.course_id ? 'पाठ्यक्रम' : 'सामान्य',
          content: n.content_markdown || '',
          updatedAt: n.updated_at || n.created_at || '',
          isPinned: Boolean(n.is_pinned),
        }));
        setNotes(mapped);
        if (mapped.length > 0) setActiveNoteId(mapped[0].id);
      }
      setLoading(false);
    })();
    return () => {
      ignore = true;
    };
  }, []);

  const activeNote = notes.find((n) => n.id === activeNoteId) || notes[0];

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      n.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleTogglePin = (id: string) => {
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, isPinned: !n.isPinned } : n)));
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (activeNoteId === id && notes.length > 1) {
      setActiveNoteId(notes.find((n) => n.id !== id)?.id || '');
    }
    lmsAPI.deleteNote(id).catch(() => undefined);
  };

  const handleCopy = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const res = await lmsAPI.createNote({ title: newTitle, contentMarkdown: newContent });
    const created: Note = {
      id: String(res.data?.note_id || res.data?.id || `n_${Date.now()}`),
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
            {loading ? (
              <div className="py-10 flex justify-center">
                <div className="w-7 h-7 border-4 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="py-10 text-center text-slate-500 text-xs">
                अभी कोई टिप्पणी नहीं — &ldquo;नवीन टिप्पणी लिखें&rdquo; से पहली टिप्पणी सहेजें।
              </div>
            ) : (
              filteredNotes.map((note) => {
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
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Note Reader & Editor */}
        {activeNote ? (
          <NoteReaderPane note={activeNote} copiedId={copiedId} onCopy={handleCopy} onDelete={handleDeleteNote} />
        ) : (
          <div className="lg:col-span-2 p-12 text-center text-slate-500">कोई टिप्पणी चयनित नहीं है।</div>
        )}
      </div>

      {showNewModal && (
        <NewNoteModal
          newTag={newTag}
          newTitle={newTitle}
          newContent={newContent}
          onTag={setNewTag}
          onTitle={setNewTitle}
          onContent={setNewContent}
          onSubmit={handleCreateNote}
          onClose={() => setShowNewModal(false)}
        />
      )}
    </div>
  );
};