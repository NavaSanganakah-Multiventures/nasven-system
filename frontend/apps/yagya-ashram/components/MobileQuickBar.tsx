'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Mobile Quick Action Bar (Bottom Navigation)
 */

import React from 'react';
import { Flame, Calendar, HeartHandshake, MessageCircle, BookOpen } from 'lucide-react';

interface MobileQuickBarProps {
  onOpenBooking: () => void;
  onOpenShiksha: () => void;
}

export function MobileQuickBar({ onOpenBooking, onOpenShiksha }: MobileQuickBarProps) {
  const handleWhatsApp = () => {
    const text = encodeURIComponent('नमस्ते आचार्य जी, मुझे यज्ञ आश्रम डिजिटल पोर्टल के पञ्चाङ्ग व वैदिक शिक्षा के विषय में जानकारी चाहिए।');
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-lg border-t border-amber-500/20 px-3 py-1.5 shadow-2xl">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {/* 1. Services */}
        <a
          href="#services"
          className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-amber-400 py-1 transition"
        >
          <BookOpen className="w-4 h-4" />
          <span className="text-[10px] font-sans font-medium">अनुष्ठान</span>
        </a>

        {/* 2. Panchang */}
        <a
          href="#panchang"
          className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-amber-400 py-1 transition"
        >
          <Calendar className="w-4 h-4" />
          <span className="text-[10px] font-sans font-medium">पंचांग</span>
        </a>

        {/* 3. Center Highlight: Sankalp Booking */}
        <button
          onClick={onOpenBooking}
          className="flex flex-col items-center -mt-5 transition cursor-pointer group"
        >
          <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-orange-600 via-amber-500 to-amber-300 p-0.5 shadow-lg shadow-orange-600/40 group-hover:scale-105 transition">
            <div className="w-full h-full bg-surface-2 rounded-full flex items-center justify-center">
              <Flame className="w-6 h-6 text-amber-400 animate-pulse" />
            </div>
          </div>
          <span className="text-[10px] font-bold text-amber-300 mt-0.5">संकल्प</span>
        </button>

        {/* 4. Shiksha */}
        <button
          onClick={onOpenShiksha}
          className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-amber-400 py-1 transition cursor-pointer"
        >
          <HeartHandshake className="w-4 h-4" />
          <span className="text-[10px] font-sans font-medium">शिक्षा</span>
        </button>

        {/* 5. WhatsApp Contact */}
        <button
          onClick={handleWhatsApp}
          className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-emerald-400 py-1 transition cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] font-sans font-medium">संपर्क</span>
        </button>
      </div>
    </div>
  );
}

