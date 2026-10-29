'use client';

import React, { useState } from 'react';
import {
  MapPin,
  CheckCircle,
  Clock,
  Award,
  Sparkles,
  Printer,
  Download,
  Calendar,
  ChevronRight,
  TrendingUp,
  BookOpen,
} from 'lucide-react';
import { StudentProfile } from '@/lib/lmsData';
import confetti from 'canvas-confetti';

interface LearningPathViewProps {
  profile: StudentProfile;
}

export const LearningPathView: React.FC<LearningPathViewProps> = ({ profile }) => {
  const [showReportCard, setShowReportCard] = useState(false);

  const roadmapSteps = [
    {
      id: 1,
      title: 'प्रथम चरण: काल स्वरूप एवं वैदिक ब्रह्माण्ड परिचय',
      status: 'completed',
      duration: '8 घण्टे',
      description: 'त्रुटि, वेध, लव, निमेष से महायुग काल गणना एवं सौरमण्डल संरचना।',
    },
    {
      id: 2,
      title: 'द्वितीय चरण: भचक्र एवं नक्षत्र 27 विभाजन',
      status: 'completed',
      duration: '10 घण्टे',
      description: '360° राशि चक्र, अयनांश और विषुवत रेखा सम्पात का व्यावहारिक वेध।',
    },
    {
      id: 3,
      title: 'तृतीय चरण (वर्तमान): सायन-निरयन एवं ग्रहण गणित',
      status: 'in_progress',
      duration: '14 घण्टे',
      description: 'सूर्य एवं चन्द्र ग्रहण के सटीक समय और स्पर्श-मोक्ष की ज्यामितीय गणना।',
    },
    {
      id: 4,
      title: 'चतुर्थ चरण: पाणिनीय अष्टाध्यायी एवं भाषा विज्ञान',
      status: 'upcoming',
      duration: '18 घण्टे',
      description: 'माहेश्वर सूत्र, 4000 सूत्रों की कम्प्यूटेशनल संरचना और शब्द-सिद्धि।',
    },
    {
      id: 5,
      title: 'पंचम चरण: सिद्धान्त शिरोमणि एवं आधुनिक खगोलिकी तुलना',
      status: 'upcoming',
      duration: '22 घण्टे',
      description: 'भास्कराचार्य और सूर्य सिद्धान्त के नियमों का नासा मॉडल्स के साथ समन्वय।',
    },
  ];

  const handleGenerateReport = () => {
    setShowReportCard(true);
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#F59E0B', '#38BDF8', '#10B981'],
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/80 to-sky-950/20 border border-slate-800">
        <div>
          <span className="px-2.5 py-0.5 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30">
            एआई-अनुकूलित व्यक्तिगत शिक्षण पथ
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 mt-2 font-serif">
            व्यक्तिगत स्वाध्याय पथ एवं प्रगति विश्लेषण
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            आपकी सीखने की गति और अभिरुचि के अनुसार निर्धारित वैदिक व वैज्ञानिक अध्ययन सोपान
          </p>
        </div>

        <button
          onClick={handleGenerateReport}
          className="mt-4 sm:mt-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 text-slate-950 font-semibold text-xs flex items-center space-x-2 transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Award className="w-4 h-4" />
          <span>प्रगति पत्र (Report) जनरेट करें</span>
        </button>
      </div>

      {/* Stats Summary HUD */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">कुल स्वाध्याय अवधि</div>
          <div className="text-xl font-bold text-slate-100 font-mono">
            {profile.studyHours} <span className="text-xs font-normal text-slate-400">घण्टे</span>
          </div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">लाइव वेदिका उपस्थिति</div>
          <div className="text-xl font-bold text-emerald-400 font-mono">94.2%</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">क्विज़ औसत प्राप्तांक</div>
          <div className="text-xl font-bold text-amber-400 font-mono">88.5%</div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">अखंड तपस्या स्ट्रीक</div>
          <div className="text-xl font-bold text-orange-400 font-mono">
            {profile.streakDays} <span className="text-xs font-normal text-slate-400">दिन</span>
          </div>
        </div>
      </div>

      {/* Adaptive Roadmap Timeline */}
      <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-slate-100 flex items-center space-x-2 font-serif">
            <MapPin className="w-4 h-4 text-amber-400" />
            <span>अन्वेषण सोपान क्रम (Personalized Learning Milestones)</span>
          </h2>
          <span className="text-xs text-slate-400 font-mono">लक्ष्य: &lsquo;आदित्य साधक&rsquo; उपाधि</span>
        </div>

        <div className="relative pl-6 space-y-8 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-800">
          {roadmapSteps.map((step) => {
            const isCompleted = step.status === 'completed';
            const isInProgress = step.status === 'in_progress';

            return (
              <div key={step.id} className="relative group">
                {/* Node icon */}
                <div
                  className={`absolute -left-6 top-0 w-5 h-5 rounded-full flex items-center justify-center -translate-x-1/2 transition ${
                    isCompleted
                      ? 'bg-emerald-500 text-slate-950'
                      : isInProgress
                      ? 'bg-amber-500 text-slate-950 ring-4 ring-amber-500/20 animate-pulse'
                      : 'bg-slate-800 text-slate-500 border border-slate-700'
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-3.5 h-3.5" />
                  ) : (
                    <span className="text-[10px] font-bold">{step.id}</span>
                  )}
                </div>

                {/* Content Box */}
                <div
                  className={`p-4 rounded-xl border text-xs space-y-1.5 transition ${
                    isInProgress
                      ? 'border-amber-500/40 bg-amber-500/10 shadow-lg shadow-amber-500/5'
                      : isCompleted
                      ? 'border-slate-800/80 bg-slate-950/60'
                      : 'border-slate-800/40 bg-slate-950/30 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-100">{step.title}</h3>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                      {step.duration}
                    </span>
                  </div>
                  <p className="text-slate-400 leading-relaxed">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Generated Report Card Modal */}
      {showReportCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0a0f24] border border-amber-500/30 p-8 space-y-6 shadow-2xl relative overflow-hidden">
            {/* Watermark / Seal */}
            <div className="absolute right-4 bottom-4 opacity-5 pointer-events-none text-9xl font-serif">
              ॐ
            </div>

            {/* Header */}
            <div className="text-center pb-6 border-b border-slate-800 relative">
              <span className="text-[11px] font-mono tracking-widest text-amber-400 uppercase">
                NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED
              </span>
              <h2 className="text-2xl font-bold text-slate-100 font-serif mt-1">
                आदित्यान्वेषण स्वाध्याय वेदिका
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                आधिकारिक स्वाध्याय प्रगति पत्र (Official Academic & Sadhana Dossier)
              </p>
            </div>

            {/* Student Info Grid */}
            <div className="grid grid-cols-2 gap-4 text-xs bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-500">साधक का नाम:</span>
                <p className="text-sm font-bold text-slate-100 mt-0.5">{profile.name}</p>
              </div>
              <div>
                <span className="text-slate-500">साधक अनुक्रमांक (ID):</span>
                <p className="text-sm font-mono text-amber-400 mt-0.5">{profile.studentId}</p>
              </div>
              <div>
                <span className="text-slate-500">वर्तमान श्रेणी:</span>
                <p className="text-xs font-semibold text-sky-400 mt-0.5">{profile.tierLevel}</p>
              </div>
              <div>
                <span className="text-slate-500">जारी दिनांक:</span>
                <p className="text-xs font-mono text-slate-300 mt-0.5">24 अक्टूबर 2026</p>
              </div>
            </div>

            {/* Academic Evaluation Summary */}
            <div className="space-y-3 text-xs">
              <h3 className="font-semibold text-slate-200">मूल्यांकन सारांश:</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">कुल ज्ञान अंक</div>
                  <div className="text-base font-bold text-amber-400 font-mono">
                    {profile.gyanPoints} XP
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">स्वाध्याय समय</div>
                  <div className="text-base font-bold text-slate-100 font-mono">
                    {profile.studyHours} hrs
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-500">क्विज़ सटीकता</div>
                  <div className="text-base font-bold text-emerald-400 font-mono">88.5%</div>
                </div>
              </div>
            </div>

            {/* Acharya Remarks */}
            <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs space-y-1">
              <span className="font-semibold text-amber-300">आचार्य अभ्युक्ति (Remarks):</span>
              <p className="text-slate-300 leading-relaxed italic">
                &ldquo;साधक आदित्य नारायण शर्मा ने सूर्य सिद्धान्त एवं पाणिनीय सूत्रों में उत्कृष्ट मेधा एवं
                निरंतरता प्रदर्शित की है। दैनिक स्वाध्याय की इनकी 14-दिवसीय अखंड श्रृंखला प्रशंसनीय
                है।&rdquo;
              </p>
              <div className="text-right pt-2 font-serif text-slate-400">
                — आचार्य पं. धीरेन्द्र त्रिपाठी (मुख्य निदेशक, Nasven)
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowReportCard(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs hover:bg-slate-700 transition cursor-pointer"
              >
                बंद करें
              </button>

              <div className="flex space-x-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>प्रिंट करें</span>
                </button>
                <button
                  onClick={() => {
                    alert('डिजिटल हस्ताक्षरित प्रगति पत्र (PDF) डाउनलोड हो रहा है...');
                    setShowReportCard(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center space-x-1.5 transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>प्रमाणपत्र डाउनलोड करें (PDF)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
