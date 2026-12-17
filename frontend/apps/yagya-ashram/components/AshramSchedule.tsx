'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Vedic Ashram Daily Schedule
 */

import React from 'react';
import { Clock, Moon, Flame, Heart, BookOpen, Utensils, Sparkles, type LucideIcon } from 'lucide-react';

interface ScheduleSlot {
  time: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  highlight?: boolean;
}

const SCHEDULE_SLOTS: ScheduleSlot[] = [
  {
    time: '०४:३० प्रातः',
    title: 'ब्रह्म मुहूर्त जागरण एवं वेदपाठ',
    desc: 'समस्त साधक एवं बटुकों द्वारा ओंकार ध्वनि, गायत्री महामंत्र एवं वैदिक ऋचाओं का सामूहिक उच्चारण।',
    icon: Sparkles,
  },
  {
    time: '०५:१५ प्रातः',
    title: 'सुरभि कामधेनु गोशाला सेवा',
    desc: 'देशी गिर व साहीवाल गोमाता को नित्य आहार, स्नान, गो-आरती एवं यज्ञ हेतु शुद्ध गोदुग्ध दोहन।',
    icon: Heart,
  },
  {
    time: '०६:२५ प्रातः',
    title: 'नित्य प्रातःकालीन वैदिक अग्निहोत्र',
    desc: 'सूर्योदय के सटीक क्षण पर ताम्र कुण्ड में शुद्ध गोघृत, समिधा एवं अक्षत द्वारा विश्व शांति हविष्य अर्पण।',
    icon: Flame,
    highlight: true,
  },
  {
    time: '०८:०० प्रातः',
    title: 'आदित्य गुरुकुल बटुक वेदाध्ययन',
    desc: 'शुक्ल यजुर्वेद, सामवेद, वेदांग ज्योतिष एवं षोडश संस्कारों का पारंपरिक गुरु-शिष्य क्रम में शिक्षण।',
    icon: BookOpen,
  },
  {
    time: '१२:०० मध्याह्न',
    title: 'मध्याह्न स्वाध्याय एवं सात्विक दिनचर्या',
    desc: 'साधकों एवं बटुकों हेतु शुद्ध सात्विक जीवन-अनुशासन तथा प्रातःकालीन स्वाध्याय विषयों का मनन।',
    icon: Utensils,
  },
  {
    time: '०३:३० अपराह्न',
    title: 'स्वाध्याय, उपनिषद् एवं संस्कृत शिक्षण',
    desc: 'वेदान्त दर्शन, भगवद्गीता, पाणिनीय व्याकरण एवं वैदिक कर्मकांड की विशेष कक्षाएं।',
    icon: BookOpen,
  },
  {
    time: '०५:४५ सायं',
    title: 'गोधूलि वेला नित्य सायंकालीन अग्निहोत्र',
    desc: 'सूर्यास्त वेला में पावक अग्नि में दिव्य आहुति, पर्यावरण शुद्धि एवं मानसिक शांति हेतु सामूहिक हवन।',
    icon: Flame,
    highlight: true,
  },
  {
    time: '०७:०० सायं',
    title: 'संध्या आरती एवं हरिनाम संकीर्तन',
    desc: 'वैदिक आरती, शंखनाद, घंटी-घड़ियाल एवं शांति पाठ द्वारा दिन के कर्मों का भगवदार्पण।',
    icon: Moon,
  },
];

export function AshramSchedule() {
  return (
    <section id="schedule" className="py-20 bg-background relative border-t border-slate-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>वैदिक दिनचर्या</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            आश्रम नित्य दिनचर्या क्रम
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            ब्रह्म मुहूर्त से लेकर शयन काल तक आश्रम की प्रत्येक घड़ी वैदिक अनुशासन, साधना
            एवं गोसेवा को समर्पित है।
          </p>
        </div>

        {/* Timeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SCHEDULE_SLOTS.map((slot, idx) => {
            const Icon = slot.icon;
            return (
              <div
                key={idx}
                className={`p-5 rounded-2xl border transition flex items-start gap-4 ${
                  slot.highlight
                    ? 'bg-gradient-to-r from-orange-950/30 via-surface-2 to-surface border-orange-500/40 shadow-lg shadow-orange-500/5'
                    : 'bg-surface border-slate-800/80 hover:border-amber-500/30'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    slot.highlight
                      ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                      : 'bg-slate-900 text-amber-400 border border-slate-800'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-grow">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                      {slot.time}
                    </span>
                    {slot.highlight && (
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                        मुख्य वेला
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif text-sm sm:text-base font-bold text-slate-100">
                    {slot.title}
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed font-sans">
                    {slot.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

