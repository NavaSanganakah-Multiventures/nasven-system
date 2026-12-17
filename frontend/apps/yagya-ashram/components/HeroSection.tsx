'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Divine Hero Section
 */

import React from 'react';
import { Flame, BookOpen } from 'lucide-react';

interface HeroSectionProps {
  onOpenBooking: () => void;
}

export function HeroSection({ onOpenBooking }: HeroSectionProps) {
  return (
    <section className="relative overflow-hidden py-16 lg:py-24 bg-gradient-to-b from-background via-surface-2 to-background">
      {/* Background Sacred Glow & Geometry */}
      <div aria-hidden className="absolute inset-0 bg-grid-pattern opacity-60 [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center select-none">
        <span className="font-serif text-[22rem] sm:text-[30rem] leading-none text-amber-500/[0.04]">ॐ</span>
      </div>
      <div aria-hidden className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-orange-600/10 blur-[140px] rounded-full pointer-events-none" />
      <div aria-hidden className="absolute top-1/4 right-1/4 w-[400px] h-[400px] bg-amber-500/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          {/* Sacred Live Status */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] sm:text-xs font-serif shadow-inner leading-relaxed text-left">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block shrink-0" />
            <span>अखण्ड वैदिक अग्निहोत्र तीर्थ • ऋग्वेद मन्त्र १.१.१ • यज्ञो वै श्रेष्ठतमं कर्म</span>
          </div>

          {/* Sanskrit Shloka Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-950/20 border border-amber-500/30 max-w-2xl mx-auto shadow-2xl">
            <p className="font-serif text-base sm:text-lg text-amber-200 leading-relaxed tracking-wide">
              “ॐ अग्निमीळे पुरोहितं यज्ञस्य देवमृत्विजम्।<br className="hidden sm:inline" />
              होतारं रत्नधातमम्॥”
            </p>
            <span className="text-[11px] text-amber-400/80 block mt-1 font-sans">
              (हम ज्ञानस्वरूप, सबके पोषक, देवयज्ञ के पुरोहित एवं दिव्य रत्नों को धारण करने वाले अग्निदेव की स्तुति करते हैं।)
            </span>
          </div>

          {/* Main Title */}
          <h1 className="text-balance text-glow-amber font-serif text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-foreground leading-tight">
            सनातन वैदिक यज्ञ एवं<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-orange-500">
              आध्यात्मिक साधना का पावन धाम
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-sans max-w-2xl mx-auto">
            यज्ञ आश्रम भारतीय सनातन संस्कृति, नित्य अग्निहोत्र, गोसंरक्षण, एवं वेद-वेदांग
            के अध्ययन-अध्यापन को समर्पित एक संप्रभु आध्यात्मिक संस्थान है। अपने कुल, पितरों एवं
            राष्ट्र-कल्याण हेतु पावन यज्ञ में भागीदार बनें।
          </p>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
            <button
              onClick={onOpenBooking}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-accent-contrast font-bold text-sm tracking-wide shadow-xl shadow-orange-600/30 hover:scale-105 transition cursor-pointer flex items-center gap-2"
            >
              <Flame className="w-5 h-5" />
              <span>ऑनलाइन यज्ञ संकल्प लें</span>
            </button>
            <a
              href="#services"
              className="px-6 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/30 text-amber-300 font-semibold text-sm hover:scale-105 transition flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>पावन अनुष्ठान देखें</span>
            </a>
          </div>

          {/* Key Statistics Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-8 border-t border-slate-800/80">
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
              <p className="font-serif text-2xl font-bold text-amber-400">षोडश</p>
              <p className="text-xs text-slate-400 mt-1">वैदिक संस्कार अध्ययन</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
