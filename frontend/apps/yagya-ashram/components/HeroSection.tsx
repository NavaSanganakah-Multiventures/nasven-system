'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Divine Hero Section
 */

import React from 'react';
import { Flame, Sparkles, BookOpen, Compass } from 'lucide-react';

interface HeroSectionProps {
  onOpenBooking: () => void;
}

export function HeroSection({ onOpenBooking }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden py-16 lg:py-24 bg-gradient-to-b from-[#080c16] via-[#0d1322] to-[#080c16]">
      {/* Background Sacred Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-orange-600/10 blur-[130px] rounded-full pointer-events-none" />
      <div className="absolute top-1/4 right-1/4 w-[350px] h-[350px] bg-amber-500/10 blur-[100px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          {/* Sacred Vedic Tag */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-serif shadow-inner">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>ऋग्वेद मन्त्र १.१.१ • यज्ञो वै श्रेष्ठतमं कर्म</span>
          </div>

          {/* Sanskrit Sloka Banner */}
          <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/20 max-w-2xl mx-auto shadow-xl">
            <p className="font-serif text-sm sm:text-base text-amber-200/90 leading-relaxed tracking-wide">
              “ॐ अग्निमीळे पुरोहितं यज्ञस्य देवमृत्विजम्।<br className="hidden sm:inline" />
              होतारं रत्नधातमम्॥”
            </p>
          </div>

          {/* Main Title */}
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-tight">
            सनातन वैदिक यज्ञ एवं<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-orange-500">
              आध्यात्मिक साधना का पावन धाम
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-sans max-w-2xl mx-auto">
            यज्ञ आश्रम भारतीय सनातन संस्कृति, नित्य अग्निहोत्र, गोसंरक्षण, एवं वेद-वेदांग
            के अध्ययन-अध्यापन को समर्पित एक संप्रभु आध्यात्मिक संस्थान है। अपने कुल, पितरों एवं
            राष्ट्र-कल्याण हेतु पावन यज्ञ में भागीदार बनें।
          </p>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
            <button
              onClick={onOpenBooking}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-black font-bold text-sm tracking-wide shadow-xl shadow-orange-600/30 hover:scale-105 transition cursor-pointer flex items-center gap-2"
            >
              <Flame className="w-5 h-5" />
              <span>ऑनलाइन यज्ञ संकल्प लें</span>
            </button>
            <a
              href="#projects"
              className="px-6 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/30 text-amber-300 font-semibold text-sm hover:scale-105 transition flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>आश्रम प्रकल्प जानें</span>
            </a>
          </div>

          {/* Key Statistics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-10 border-t border-slate-800/80">
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <p className="font-serif text-2xl font-bold text-amber-400">नित्य</p>
              <p className="text-xs text-slate-400 mt-1">प्रातः-सायं अग्निहोत्र</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <p className="font-serif text-2xl font-bold text-amber-400">१००+</p>
              <p className="text-xs text-slate-400 mt-1">सुरभि गोवंश सेवा</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <p className="font-serif text-2xl font-bold text-amber-400">वेद</p>
              <p className="text-xs text-slate-400 mt-1">गुरुकुल बटुक अध्ययन</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-800">
              <p className="font-serif text-2xl font-bold text-amber-400">अखंड</p>
              <p className="text-xs text-slate-400 mt-1">अन्नक्षेत्र व भंडारा</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
