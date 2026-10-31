'use client';

import React from 'react';
import { Award, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { QuizQuestion } from '@/lib/lmsData';

interface QuizResultCardProps {
  score: number;
  questions: QuizQuestion[];
  selectedAnswers: Record<number, number>;
  onReset: () => void;
}

/** मूल्यांकन परिणाम एवं विस्तृत समीक्षा (result + question-by-question review) */
export function QuizResultCard({ score, questions, selectedAnswers, onReset }: QuizResultCardProps) {
  return (
    <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-6">
      <div className="text-center py-6 border-b border-slate-800">
        <div className="w-20 h-20 rounded-full bg-amber-500/10 border-2 border-amber-500/40 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-amber-500/10">
          <Award className="w-10 h-10 text-amber-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-100 font-serif">मूल्यांकन परिणाम</h2>
        <div className="text-4xl font-extrabold text-amber-400 mt-2 font-mono">{score}%</div>
        <p className="text-xs text-slate-400 mt-1">
          {score >= 75
            ? 'उत्कृष्ट! आपने उत्तम शास्त्र प्रवीणता का परिचय दिया है।'
            : 'अच्छा प्रयास! कुछ सूत्रों का पुनः स्वाध्याय आवश्यक है।'}
        </p>
        <button
          onClick={onReset}
          className="mt-4 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center space-x-2 transition cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>पुनः परीक्षा दें</span>
        </button>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-200">विस्तृत व्याख्या एवं समीक्षा</h3>
        {questions.map((q, qIdx) => {
          const userAns = selectedAnswers[qIdx];
          const isCorrect = userAns === q.correctIndex;
          return (
            <div
              key={q.id}
              className={`p-4 rounded-xl border text-xs space-y-2 ${
                isCorrect ? 'border-emerald-500/30 bg-emerald-950/20' : 'border-rose-500/30 bg-rose-950/20'
              }`}
            >
              <div className="flex items-start justify-between">
                <span className="font-semibold text-slate-200">
                  {qIdx + 1}. {q.question}
                </span>
                {isCorrect ? (
                  <span className="flex items-center space-x-1 text-emerald-400 font-bold text-[11px]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>सत्य (+25 XP)</span>
                  </span>
                ) : (
                  <span className="flex items-center space-x-1 text-rose-400 font-bold text-[11px]">
                    <XCircle className="w-4 h-4" />
                    <span>अशुद्ध</span>
                  </span>
                )}
              </div>
              <p className="text-slate-300">
                <span className="text-slate-500">शुद्ध उत्तर:</span>{' '}
                <strong className="text-amber-300">{q.options[q.correctIndex]}</strong>
              </p>
              <p className="text-slate-400 leading-relaxed bg-slate-950/50 p-2.5 rounded-lg border border-slate-800">
                <span className="text-amber-400 font-medium">शास्त्रोक्त व्याख्या:</span> {q.explanation}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}