'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Primary Navigation Bar
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { Flame, Menu, X, User, HeartHandshake } from 'lucide-react';

interface NavbarProps {
  onOpenBooking: () => void;
  onOpenShiksha: () => void;
}

export function Navbar({ onOpenBooking, onOpenShiksha }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-40 bg-background/95 backdrop-blur-md border-b border-amber-500/20 shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo & Title */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-600 via-amber-500 to-amber-300 p-0.5 shadow-lg shadow-orange-500/20 group-hover:scale-105 transition">
              <div className="w-full h-full bg-surface-2 rounded-[14px] flex items-center justify-center">
                <Flame className="w-6 h-6 text-amber-400 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-xl sm:text-2xl font-bold tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400">
                  यज्ञ आश्रम
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono uppercase bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded-full">
                  वैदिक पीठ
                </span>
              </div>
              <p className="text-[10px] font-sans text-amber-200/60 tracking-wider">
                सत्यं वद धर्मं चर • नवसङ्गणकः मल्टीवेंचर्स
              </p>
            </div>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden xl:flex items-center gap-5 text-xs font-semibold text-slate-300">
            <a href="#services" className="hover:text-amber-300 transition">यज्ञ अनुष्ठान</a>
            <a href="#panchang" className="hover:text-amber-300 transition">पंचांग व मुहूर्त</a>
            <a href="#vidhi" className="hover:text-amber-300 transition">अग्निहोत्र विधि</a>
            <a href="#darshan" className="hover:text-amber-300 transition">तीर्थ दर्शन</a>
            <a href="#schedule" className="hover:text-amber-300 transition">दिनचर्या</a>
            <a href="#testimonials" className="hover:text-amber-300 transition">अनुभव</a>
            <a href="#faq" className="hover:text-amber-300 transition">समाधान</a>
            <a href="#shiksha" className="hover:text-amber-300 transition">वेद-शिक्षा</a>
          </div>

          {/* Action Buttons */}
          <div className="hidden sm:flex items-center gap-2.5">
            <button
              onClick={onOpenShiksha}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <HeartHandshake className="w-4 h-4 text-amber-400" />
              <span>वेद-शिक्षा</span>
            </button>
            <button
              onClick={onOpenBooking}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-accent-contrast text-xs font-bold shadow-lg shadow-orange-600/30 transition cursor-pointer flex items-center gap-1.5"
            >
              <Flame className="w-4 h-4" />
              <span>यज्ञ संकल्प</span>
            </button>
            <Link
              href="/auth"
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 transition"
              title="सदस्य प्रवेश (SSO Login)"
              aria-label="सदस्य प्रवेश"
            >
              <User className="w-4 h-4" />
            </Link>
          </div>

          {/* Mobile Hamburger */}
          <div className="flex xl:hidden items-center gap-2">
            <button
              onClick={onOpenBooking}
              className="px-3 py-1.5 rounded-lg bg-amber-500 text-accent-contrast text-xs font-bold sm:hidden"
            >
              संकल्प
            </button>
            <button
              onClick={() => setIsOpen(!isOpen)}
              aria-expanded={isOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={isOpen ? 'मेन्यू बंद करें' : 'मेन्यू खोलें'}
              className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-300"
            >
              {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isOpen && (
        <div id="mobile-nav-drawer" className="xl:hidden bg-surface border-b border-amber-500/20 px-4 pt-3 pb-6 space-y-2.5 text-sm font-semibold text-slate-200">
          <a href="#services" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">यज्ञ अनुष्ठान</a>
          <a href="#panchang" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">पंचांग व मुहूर्त</a>
          <a href="#vidhi" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">अग्निहोत्र विधि व मन्त्र</a>
          <a href="#darshan" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">तीर्थ परिसर दर्शन</a>
          <a href="#schedule" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">आश्रम दिनचर्या</a>
          <a href="#testimonials" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">यजमान अनुभव</a>
          <a href="#faq" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">शास्त्रीय समाधान</a>
          <a href="#shiksha" onClick={() => setIsOpen(false)} className="block py-1 hover:text-amber-400">वैदिक शिक्षा संकाय</a>
          <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
            <button
              onClick={() => { setIsOpen(false); onOpenShiksha(); }}
              className="w-full py-2.5 rounded-xl bg-slate-900 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <HeartHandshake className="w-4 h-4" /> वेद-ज्ञान संकाय
            </button>
            <Link
              href="/auth"
              onClick={() => setIsOpen(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold text-center"
            >
              सदस्य प्रवेश (SSO Login)
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
