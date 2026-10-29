'use client';

import React, { useState } from 'react';
import {
  HelpCircle,
  MessageCircle,
  ThumbsUp,
  CheckCircle,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  Send,
} from 'lucide-react';
import { DoubtItem } from '@/lib/lmsData';
import confetti from 'canvas-confetti';

interface DoubtSolverViewProps {
  doubts: DoubtItem[];
  onAddDoubt: (newDoubt: DoubtItem) => void;
}

export const DoubtSolverView: React.FC<DoubtSolverViewProps> = ({ doubts, onAddDoubt }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'resolved' | 'open'>('all');
  const [showAskModal, setShowAskModal] = useState(false);

  // New Doubt Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseTag, setCourseTag] = useState('वैदिक खगोल शास्त्र');

  const filteredDoubts = doubts.filter((d) => {
    const matchesSearch =
      d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.description.toLowerCase().includes(searchTerm.toLowerCase());
    if (activeFilter === 'resolved') return matchesSearch && d.isResolved;
    if (activeFilter === 'open') return matchesSearch && !d.isResolved;
    return matchesSearch;
  });

  const handleSubmitDoubt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    const newDoubt: DoubtItem = {
      id: `d_${Date.now()}`,
      title,
      description,
      author: 'आदित्य नारायण शर्मा (आप)',
      courseTag,
      timestamp: 'अभी-अभी',
      upvotes: 1,
      answersCount: 1,
      isResolved: false,
      answers: [
        {
          id: `a_${Date.now()}`,
          author: 'आदित्य ज्ञान-सहायक (AI Guru)',
          role: 'ai_guru',
          text: `आपके प्रश्न "${title}" के सन्दर्भ में: शास्त्रोक्त दृष्टि से इस पर शीघ्र ही आचार्य जी द्वारा आधिकारिक व्याख्या उपलब्ध कराई जाएगी। तब तक सन्दर्भ हेतु सूर्य सिद्धान्त के अध्याय 2 का अवलोकन करें।`,
          timestamp: 'अभी-अभी',
          upvotes: 2,
        },
      ],
    };

    onAddDoubt(newDoubt);
    setShowAskModal(false);
    setTitle('');
    setDescription('');

    confetti({
      particleCount: 40,
      spread: 60,
      origin: { y: 0.6 },
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-sky-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30">
            स्वाध्याय संशय निवारण
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            शास्त्र संशय एवं जिज्ञासा समाधान
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            आचार्य गण एवं सहपाठियों से सीधे शास्त्र सम्मत उत्तर और मार्गदर्शन प्राप्त करें
          </p>
        </div>

        <button
          onClick={() => setShowAskModal(true)}
          className="mt-4 sm:mt-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-semibold text-xs flex items-center space-x-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>नया संशय पूछें (+10 XP)</span>
        </button>
      </div>

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="संशय या सूत्र खोजें..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/40"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
              activeFilter === 'all'
                ? 'bg-slate-800 text-slate-100 border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            सभी प्रश्न ({doubts.length})
          </button>
          <button
            onClick={() => setActiveFilter('resolved')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
              activeFilter === 'resolved'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            समाधान प्राप्त
          </button>
          <button
            onClick={() => setActiveFilter('open')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition ${
              activeFilter === 'open'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            असमाधित
          </button>
        </div>
      </div>

      {/* Doubts Feed */}
      <div className="space-y-4">
        {filteredDoubts.map((doubt) => (
          <div
            key={doubt.id}
            className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-slate-700/80 transition space-y-4"
          >
            {/* Header info */}
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center space-x-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    {doubt.courseTag}
                  </span>
                  {doubt.isResolved ? (
                    <span className="flex items-center space-x-1 text-[11px] font-medium text-emerald-400">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>समाधान प्राप्त</span>
                    </span>
                  ) : (
                    <span className="text-[11px] text-amber-400">समीक्षा में</span>
                  )}
                  <span className="text-[11px] text-slate-500">• {doubt.timestamp}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-100">{doubt.title}</h3>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{doubt.description}</p>

            {/* Author & Upvotes */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-slate-800/60">
              <span className="text-slate-400">जिज्ञासु: {doubt.author}</span>
              <div className="flex items-center space-x-4">
                <button className="flex items-center space-x-1.5 text-slate-400 hover:text-amber-400 transition cursor-pointer">
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>{doubt.upvotes}</span>
                </button>
                <span className="flex items-center space-x-1.5 text-slate-400">
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{doubt.answersCount} समाधान</span>
                </span>
              </div>
            </div>

            {/* Answers Box */}
            {doubt.answers && doubt.answers.length > 0 && (
              <div className="mt-3 pl-4 border-l-2 border-amber-500/40 space-y-3 bg-slate-950/40 p-3 rounded-r-xl">
                {doubt.answers.map((ans) => (
                  <div key={ans.id} className="text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <UserCheck className="w-3.5 h-3.5 text-amber-400" />
                        <span className="font-semibold text-slate-200">{ans.author}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300">
                          {ans.role}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500">{ans.timestamp}</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">{ans.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Ask Doubt Modal */}
      {showAskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>नया शास्त्र संशय प्रस्तुत करें</span>
            </h3>

            <form onSubmit={handleSubmitDoubt} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  पाठ्यक्रम / विषय चुनें
                </label>
                <select
                  value={courseTag}
                  onChange={(e) => setCourseTag(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200"
                >
                  <option value="वैदिक खगोल शास्त्र">वैदिक खगोल शास्त्र</option>
                  <option value="संस्कृत व्याकरण (अष्टाध्यायी)">संस्कृत व्याकरण (अष्टाध्यायी)</option>
                  <option value="उपनिषद् दर्शन">उपनिषद् दर्शन</option>
                  <option value="वैदिक गणित">वैदिक गणित</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  संशय का शीर्षक (Brief Title)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="उदा. चरखण्ड और अयनांश के सम्बन्ध में प्रश्न"
                  className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  विस्तृत विवरण (Description)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="अपने संशय को स्पष्ट रूप से लिखें ताकि आचार्य जी समुचित सूत्र दे सकें..."
                  className="w-full h-28 py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-100 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAskModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
                >
                  संशय प्रकाशित करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
