'use client';

import React, { useState } from 'react';
import {
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  RotateCcw,
  ArrowRight,
  ChevronLeft,
} from 'lucide-react';
import { SAMPLE_QUIZ_QUESTIONS, QuizQuestion } from '@/lib/lmsData';
import confetti from 'canvas-confetti';

interface QuizEngineViewProps {
  onQuizCompleted: (scorePercentage: number, xpEarned: number) => void;
}

export const QuizEngineView: React.FC<QuizEngineViewProps> = ({ onQuizCompleted }) => {
  const [questions] = useState<QuizQuestion[]>(SAMPLE_QUIZ_QUESTIONS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  const currentQ = questions[currentIndex];
  const isAnswered = selectedAnswers[currentIndex] !== undefined;

  const handleSelectOption = (optIdx: number) => {
    if (isSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentIndex]: optIdx,
    }));
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleSubmitQuiz = () => {
    let correctCount = 0;
    questions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correctIndex) {
        correctCount += 1;
      }
    });

    const percentage = Math.round((correctCount / questions.length) * 100);
    const xp = correctCount * 25; // 25 XP per correct answer
    setScore(percentage);
    setIsSubmitted(true);
    onQuizCompleted(percentage, xp);

    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#F59E0B', '#38BDF8', '#10B981'],
    });
  };

  const handleResetQuiz = () => {
    setSelectedAnswers({});
    setIsSubmitted(false);
    setCurrentIndex(0);
    setScore(0);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-amber-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            स्वाध्याय स्व-मूल्यांकन परीक्षा
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            वैदिक खगोल एवं शास्त्र निष्णात परीक्षा
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            प्रत्येक शुद्ध उत्तर पर +25 ज्ञान अंक (XP) प्राप्त करें
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex items-center space-x-3 text-xs">
          <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            <Clock className="w-4 h-4 text-amber-400" />
            <span className="font-mono">समय सीमा: 15 मिनट</span>
          </div>
        </div>
      </div>

      {!isSubmitted ? (
        /* Active Quiz Screen */
        <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-6">
          {/* Progress Header */}
          <div className="flex items-center justify-between text-xs text-slate-400 pb-3 border-b border-slate-800">
            <span>
              प्रश्न संख्या <strong className="text-amber-400">{currentIndex + 1}</strong> /{' '}
              {questions.length}
            </span>
            <div className="flex items-center space-x-2">
              <span className="text-[11px]">प्रगति:</span>
              <div className="w-32 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-300"
                  style={{
                    width: `${((currentIndex + 1) / questions.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Question Text */}
          <div className="space-y-2">
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              {currentQ.question}
            </h2>
          </div>

          {/* Options Grid */}
          <div className="space-y-3">
            {currentQ.options.map((opt, optIdx) => {
              const isSelected = selectedAnswers[currentIndex] === optIdx;
              return (
                <button
                  key={optIdx}
                  onClick={() => handleSelectOption(optIdx)}
                  className={`w-full text-left p-4 rounded-xl border text-xs sm:text-sm transition flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500/15 text-amber-200 font-semibold shadow-sm shadow-amber-500/10'
                      : 'border-slate-800 hover:border-slate-700 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono ${
                        isSelected
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'border border-slate-700 text-slate-400'
                      }`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span>{opt}</span>
                  </div>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
                </button>
              );
            })}
          </div>

          {/* Bottom Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 text-xs flex items-center space-x-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>पिछला</span>
            </button>

            {currentIndex === questions.length - 1 ? (
              <button
                onClick={handleSubmitQuiz}
                disabled={Object.keys(selectedAnswers).length === 0}
                className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 text-xs font-bold flex items-center space-x-1.5 shadow-md shadow-amber-500/20 cursor-pointer"
              >
                <span>परीक्षा जमा करें (Submit Test)</span>
                <Sparkles className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center space-x-1 cursor-pointer"
              >
                <span>अगला प्रश्न</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Result & Breakdown Card */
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
              onClick={handleResetQuiz}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium inline-flex items-center space-x-2 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>पुनः परीक्षा दें</span>
            </button>
          </div>

          {/* Detailed Question Review */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-slate-200">विस्तृत व्याख्या एवं समीक्षा</h3>
            {questions.map((q, qIdx) => {
              const userAns = selectedAnswers[qIdx];
              const isCorrect = userAns === q.correctIndex;

              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-xl border text-xs space-y-2 ${
                    isCorrect
                      ? 'border-emerald-500/30 bg-emerald-950/20'
                      : 'border-rose-500/30 bg-rose-950/20'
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
                    <span className="text-amber-400 font-medium">शास्त्रोक्त व्याख्या:</span>{' '}
                    {q.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
