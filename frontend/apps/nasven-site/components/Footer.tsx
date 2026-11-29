'use client';

import React from 'react';
import { ShieldCheck, Sparkles, ExternalLink, Globe, Heart, ArrowUp } from 'lucide-react';
import { GLOBAL_FOOTER_DISCLAIMER } from '@/lib/disclaimers';

interface FooterProps {
  onOpenSSO: () => void;
  onOpenVision: () => void;
  onOpenLegal: (type: string) => void;
}

export function Footer({ onOpenSSO, onOpenVision, onOpenLegal }: FooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer id="global-footer" className="bg-[#05070e] text-slate-400 border-t border-slate-850 pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Part: Columns & Navigation Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
          
          {/* Brand Info (2 cols) */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 p-[1px]">
                <div className="w-full h-full bg-[#080d19] rounded-[11px] flex items-center justify-center font-bold text-cyan-400 text-base">
                  N
                </div>
              </div>
              <span className="text-xl font-bold text-white tracking-tight">Nasven</span>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-slate-400 max-w-sm leading-relaxed">
              A visionary enterprise in modern computing. Central hub orchestrating next-generation educational platforms, real-time social networks, and serverless infrastructure.
            </p>

            <div className="mt-5 p-3 rounded-xl bg-slate-900/60 border border-slate-800 max-w-sm space-y-2">
              <div>
                <div className="text-[11px] font-mono uppercase text-slate-400">Corporate Parent</div>
                <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                  <span className="whitespace-nowrap font-bold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  CIN: U62011MP2026OPC087708
                </div>
              </div>
              <div className="pt-2 border-t border-slate-800/80 text-[11px] font-mono space-y-1">
                <div>
                  <span className="text-slate-400">Hub: </span>
                  <a href="mailto:info@nusven.com" className="text-cyan-300 hover:underline">info@nusven.com</a>
                </div>
                <div>
                  <span className="text-slate-400">Parent: </span>
                  <a href="mailto:info@navasanganaka.com" className="text-cyan-300 hover:underline">info@navasanganaka.com</a>
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: Ecosystem */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-widest text-slate-300 mb-4">Ecosystem</h4>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a href="#ecosystem" className="hover:text-cyan-300 transition-colors">
                  Educational Platforms
                </a>
              </li>
              <li>
                <a href="#ecosystem" className="hover:text-cyan-300 transition-colors">
                  Cloud Infrastructure
                </a>
              </li>
              <li>
                <a href="#ecosystem" className="hover:text-cyan-300 transition-colors">
                  Real-time Social
                </a>
              </li>
              <li>
                <a href="#ecosystem" className="hover:text-cyan-300 transition-colors">
                  AI &amp; Automation
                </a>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={onOpenSSO}
                  className="text-cyan-400 hover:text-cyan-300 font-medium transition-colors text-left"
                >
                  Nasven SSO Portal →
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Identity & Heritage */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-widest text-slate-300 mb-4">Roots &amp; Heritage</h4>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a href="#identity" className="hover:text-cyan-300 transition-colors">
                  Sanskrit Roots (Nas &amp; Ven)
                </a>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={onOpenVision}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  Vision Statement
                </button>
              </li>
              <li>
                <a href="#infrastructure" className="hover:text-cyan-300 transition-colors">
                  Edge Infrastructure
                </a>
              </li>
              <li>
                <a href="#contact" className="hover:text-cyan-300 transition-colors">
                  Research Collaboration
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal & Policy (Crucial links requested) */}
          <div>
            <h4 className="text-xs font-mono uppercase tracking-widest text-slate-300 mb-4">Governance &amp; Legal</h4>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <button 
                  type="button" 
                  onClick={() => onOpenLegal('Privacy Policy')}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('App Privacy Policy')}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  App Privacy Policy
                </button>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={() => onOpenLegal('Terms of Service')}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  Terms of Service
                </button>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={() => onOpenLegal('Legal Disclosures')}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  Legal Disclosures
                </button>
              </li>
              <li>
                <a href="#contact" className="hover:text-cyan-300 transition-colors">
                  Contact Office
                </a>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={() => onOpenLegal('Corporate Governance')}
                  className="hover:text-cyan-300 transition-colors text-left"
                >
                  Corporate Charter
                </button>
              </li>
            </ul>
          </div>

        </div>

        {/* Mandatory compliance disclaimer — every page must carry it (handbook §5.1) */}
        <div className="pt-8 border-t border-slate-800/60">
          <p
            id="global-disclaimer"
            className="text-[11px] leading-relaxed text-slate-500 max-w-4xl text-justify"
          >
            {GLOBAL_FOOTER_DISCLAIMER}
          </p>
        </div>

        {/* Bottom Part: Exact Copyright Requirement */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="text-slate-400 text-center sm:text-left">
            <span>© 2026 </span>
            <span className="whitespace-nowrap font-bold text-cyan-300 inline-block">
              NavaSanganakah Multiventures (OPC) Private Limited
            </span>
            <span>. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="hidden sm:inline">Engineered with high precision</span>
            <span className="hidden sm:inline">•</span>
            <button
              id="scroll-to-top-btn"
              type="button"
              onClick={scrollToTop}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
              title="Return to Top"
            >
              <span>Back to Top</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
}
