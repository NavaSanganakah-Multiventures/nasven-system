'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldCheck, 
  Menu, 
  X, 
  ExternalLink, 
  Sparkles, 
  Cpu, 
  Layers, 
  Lock,
  ChevronRight
} from 'lucide-react';

interface NavbarProps {
  onOpenSSO: () => void;
  onOpenVision: () => void;
}

export function Navbar({ onOpenSSO, onOpenVision }: NavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Ecosystem', href: '#ecosystem' },
    { name: 'Our Roots', href: '#identity' },
    { name: 'Architecture', href: '#infrastructure' },
    { name: 'Governance', href: '#governance' },
    { name: 'Contact', href: '#contact' },
  ];

  return (
    <header 
      id="main-navbar"
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled 
          ? 'bg-[#070b14]/85 backdrop-blur-xl border-b border-slate-800/80 shadow-2xl shadow-cyan-950/20 py-3.5' 
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          
          {/* Left: Brand Logo & Identifier */}
          <a 
            id="brand-logo-link"
            href="#" 
            className="flex items-center gap-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg p-1"
          >
            {/* Geometric Visionary Emblem */}
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 p-[1px] shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-400/40 transition-shadow">
              <div className="w-full h-full bg-[#090e1a] rounded-[11px] flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-300 text-lg tracking-wider">
                  N
                </span>
                <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-cyan-400 rounded-full blur-[1px] animate-pulse" />
              </div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-white group-hover:text-cyan-300 transition-colors font-sans">
                  Nasven
                </span>
                <span className="text-[10px] tracking-widest font-mono uppercase px-1.5 py-0.5 rounded border border-cyan-500/30 text-cyan-300 bg-cyan-500/10 hidden sm:inline-block">
                  HUB
                </span>
              </div>
              <span className="text-[11px] text-slate-400 tracking-tight flex items-center gap-1 font-mono">
                <span>Unit of:</span>
                <span className="whitespace-nowrap font-medium text-slate-300">NavaSanganakah Multiventures (OPC) Private Limited</span>
              </span>
            </div>
          </a>

          {/* Middle: Desktop Navigation Links */}
          <nav id="desktop-nav-menu" className="hidden md:flex items-center gap-1 lg:gap-2 bg-slate-900/60 p-1.5 rounded-full border border-slate-800/80 backdrop-blur-md shadow-inner shadow-black/40">
            {navLinks.map((link) => (
              <a
                key={link.name}
                id={`nav-link-${link.name.toLowerCase().replace(/\s+/g, '-')}`}
                href={link.href}
                className="px-4 py-1.5 text-xs lg:text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/80 rounded-full transition-all duration-200"
              >
                {link.name}
              </a>
            ))}
            <button
              id="nav-vision-button"
              onClick={onOpenVision}
              type="button"
              className="px-3.5 py-1.5 text-xs lg:text-sm font-medium text-cyan-300 hover:text-cyan-200 hover:bg-cyan-500/15 rounded-full transition-all flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>Vision & Ethos</span>
            </button>
          </nav>

          {/* Right: SSO Login Button & Mobile Menu Trigger */}
          <div className="flex items-center gap-3">
            <button
              id="nasven-sso-login-btn"
              onClick={onOpenSSO}
              type="button"
              className="relative group overflow-hidden rounded-xl p-[1px] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-cyan-500 via-blue-500 to-indigo-600 rounded-xl transition-all duration-300 group-hover:opacity-100 opacity-80" />
              <span className="relative flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-[11px] bg-[#090e1a] text-white font-medium text-xs sm:text-sm transition-all duration-300 group-hover:bg-[#070b14] group-hover:text-cyan-200">
                <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-cyan-400 group-hover:scale-110 transition-transform" />
                <span className="tracking-wide font-medium whitespace-nowrap">NASVEN Account Login</span>
              </span>
            </button>

            {/* Mobile Menu Button */}
            <button
              id="mobile-nav-toggle"
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-300 hover:text-white focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Navigation Dropdown */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden border-b border-slate-800 bg-[#070b14]/95 backdrop-blur-2xl px-4 pt-3 pb-6 mt-3 shadow-2xl"
          >
            <div className="flex flex-col gap-2">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-sm font-medium text-slate-300 hover:text-cyan-300 hover:bg-slate-850 rounded-lg transition-colors flex items-center justify-between"
                >
                  <span>{link.name}</span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenVision();
                }}
                className="px-3 py-2 text-sm font-medium text-cyan-300 hover:bg-cyan-500/10 rounded-lg transition-colors flex items-center justify-between text-left"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  Vision & Ethos
                </span>
                <ChevronRight className="w-4 h-4 text-cyan-500" />
              </button>
              
              <div className="pt-3 border-t border-slate-800 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenSSO();
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
                >
                  <Lock className="w-4 h-4" />
                  <span>NASVEN Account Login</span>
                </button>
              </div>

              <div className="pt-3 text-center">
                <span className="text-xs text-slate-400 font-mono">
                  Unit of: <span className="whitespace-nowrap text-cyan-400 font-semibold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
