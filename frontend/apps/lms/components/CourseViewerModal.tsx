'use client';

import React, { useState } from 'react';
import {
  X,
  Play,
  Pause,
  CheckCircle,
  FileText,
  Download,
  BookOpen,
  Volume2,
  Clock,
  Sparkles,
  ChevronRight,
  Maximize2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Course, CourseLesson } from '@/lib/lmsData';

interface CourseViewerModalProps {
  course: Course | null;
  onClose: () => void;
  onLessonComplete: (courseId: string, lessonId: string) => void;
}

export const CourseViewerModal: React.FC<CourseViewerModalProps> = ({
  course,
  onClose,
  onLessonComplete,
}) => {
  // Flatten lessons for active selection
  const allLessons = course ? course.modules.flatMap((m) => m.lessons) : [];
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState('1.0x');
  const [personalNote, setPersonalNote] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);

  if (!course || allLessons.length === 0) return null;

  const activeLesson =
    allLessons.find((l) => l.id === selectedLessonId) ||
    allLessons.find((l) => !l.completed) ||
    allLessons[0];


  const handleMarkComplete = () => {
    onLessonComplete(course.id, activeLesson.id);
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#F59E0B', '#38BDF8', '#10B981'],
    });
  };

  const handleSaveNote = () => {
    if (!personalNote.trim()) return;
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl bg-[#080d1e] border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-slate-900/60">
          <div className="flex items-center space-x-3">
            <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              स्वाध्याय वेदिका प्लेयर
            </span>
            <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate max-w-md">
              {course.title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800/80 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content Area (Split: Video/Reader Left, Syllabus Right) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-3">
          {/* Left Column: Player & Active Lesson Material */}
          <div className="lg:col-span-2 p-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800/80 space-y-6">
            {/* Simulated High-Res Video / Lecture Canvas */}
            <div className="relative aspect-video w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col justify-between p-4 group">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center space-x-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="text-slate-300 font-medium">1080p HD • Vedic Streaming</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-900/80 border border-slate-800 text-[11px]">
                  {course.instructor}
                </span>
              </div>

              {/* Center Play Button & Title */}
              <div className="text-center my-auto">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="w-16 h-16 rounded-full bg-amber-500/90 text-slate-950 flex items-center justify-center mx-auto hover:scale-110 transition shadow-lg shadow-amber-500/30 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-8 h-8 fill-slate-950" />
                  ) : (
                    <Play className="w-8 h-8 fill-slate-950 ml-1" />
                  )}
                </button>
                <p className="mt-3 text-xs text-amber-300/80 font-mono">
                  {isPlaying ? 'प्रवचन चल रहा है (Playing...)' : 'प्रवचन आरम्भ करें (Click to Play)'}
                </p>
              </div>

              {/* Video Controls Bar */}
              <div className="flex items-center justify-between text-xs text-slate-300 pt-2 border-t border-slate-800/80">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="hover:text-amber-400 transition"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                  <span className="text-[11px] font-mono text-slate-400">
                    12:45 / {activeLesson.duration}
                  </span>
                </div>
                <div className="flex items-center space-x-3">
                  <select
                    value={playbackSpeed}
                    onChange={(e) => setPlaybackSpeed(e.target.value)}
                    className="bg-slate-900 border border-slate-800 text-[11px] rounded px-1.5 py-0.5 text-slate-300"
                  >
                    <option value="0.75x">0.75x</option>
                    <option value="1.0x">1.0x (सामान्य)</option>
                    <option value="1.25x">1.25x</option>
                    <option value="1.5x">1.5x</option>
                    <option value="2.0x">2.0x</option>
                  </select>
                  <Volume2 className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            </div>

            {/* Lesson Title & Summary */}
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-slate-100">{activeLesson.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{activeLesson.summary}</p>
                </div>
                <button
                  onClick={handleMarkComplete}
                  className="px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 transition text-xs font-semibold flex items-center space-x-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <span>पाठ पूर्ण चिन्हित करें (+30 XP)</span>
                </button>
              </div>
            </div>

            {/* Quick In-Lesson Note Taking */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>स्वाध्याय तात्कालिक टिप्पणी (Quick Note)</span>
                </span>
                {noteSaved && (
                  <span className="text-[11px] text-emerald-400 font-medium">
                    ✓ ज्ञान पत्रिका में सुरक्षित!
                  </span>
                )}
              </div>
              <textarea
                value={personalNote}
                onChange={(e) => setPersonalNote(e.target.value)}
                placeholder="इस व्याख्यान से मुख्य सूत्र अथवा विचार यहाँ लिखें..."
                className="w-full h-16 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/40 resize-none"
              />
              <div className="flex justify-end mt-2">
                <button
                  onClick={handleSaveNote}
                  className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition cursor-pointer"
                >
                  टिप्पणी सहेजें (Save)
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Complete Syllabus Navigation */}
          <div className="p-6 bg-[#060913]/50 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
                <span className="text-xs font-bold text-slate-200 flex items-center space-x-2">
                  <BookOpen className="w-4 h-4 text-amber-400" />
                  <span>पाठ्यक्रम अनुक्रमणिका (Syllabus)</span>
                </span>
                <span className="text-[11px] text-amber-400 font-medium">
                  {course.progressPercent}% सम्पन्न
                </span>
              </div>

              {/* Modules list */}
              <div className="space-y-4">
                {course.modules.map((module, mIdx) => (
                  <div key={module.id} className="space-y-2">
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      {module.title}
                    </h4>
                    <div className="space-y-1">
                      {module.lessons.map((lesson) => {
                        const isCurrent = activeLesson.id === lesson.id;
                        return (
                          <div
                            key={lesson.id}
                            onClick={() => setSelectedLessonId(lesson.id)}
                            className={`flex items-center justify-between p-2.5 rounded-xl text-xs cursor-pointer transition ${
                              isCurrent
                                ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300 font-medium'
                                : 'hover:bg-slate-900/80 text-slate-400 border border-transparent'
                            }`}
                          >
                            <div className="flex items-center space-x-2.5 truncate">
                              {lesson.completed ? (
                                <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                              ) : (
                                <Play className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                              )}
                              <span className="truncate">{lesson.title}</span>
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono ml-2">
                              {lesson.duration}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Handout reference */}
            <div className="pt-4 border-t border-slate-800">
              <a
                href="#download"
                onClick={(e) => {
                  e.preventDefault();
                  alert('वैदिक स्वाध्याय मार्गदर्शिका (PDF) डाउनलोड हो रही है...');
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center justify-center space-x-2 transition"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>पाठ्य सामग्री / श्लोक संग्रह (PDF)</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
