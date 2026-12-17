'use client';

import React from 'react';
import { ShieldCheck, Sparkles, ExternalLink, Globe, Heart, ArrowUp } from 'lucide-react';
import { GlobalDisclaimer } from '@/components/GlobalDisclaimer';
import { ENTITY } from '@/components/legalContent';

interface FooterProps {
  onOpenSSO: () => void;
  onOpenVision: () => void;
}

export function Footer({ onOpenSSO, onOpenVision }: FooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer id="global-footer" className="bg-background text-muted border-t border-line pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Part: Columns & Navigation Links */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-line">
          
          {/* Brand Info (2 cols) */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 p-[1px]">
                <div className="w-full h-full bg-surface-2 rounded-[11px] flex items-center justify-center font-bold text-cyan-400 text-base">
                  N
                </div>
              </div>
              <span className="text-xl font-bold text-foreground tracking-tight">Nasven</span>
            </div>

            <p className="mt-4 text-xs sm:text-sm text-muted max-w-sm leading-relaxed">
              Sovereign Vedic computation, deterministic AI infrastructure, and the products built on them — Nasven Astrology, Yagya Ashram and Vartalekh.
            </p>

            <div className="mt-5 p-3 rounded-xl bg-surface/60 border border-line max-w-sm space-y-2">
              <div>
                <div className="text-[11px] font-mono uppercase text-muted">Corporate Parent</div>
                <div className="text-sm font-semibold text-cyan-300 mt-0.5">
                  <span className="sm:whitespace-nowrap font-bold">NavaSanganakah Multiventures (OPC) Private Limited</span>
                </div>
                <div className="text-[11px] font-mono text-muted mt-0.5">
                  CIN: U62011MP2026OPC087708
                </div>
                <div className="text-[11px] text-muted mt-1.5 leading-relaxed">
                  {ENTITY.registeredOffice}
                </div>
                <div className="text-[11px] font-mono text-muted mt-0.5">
                  <a href="tel:+919669509950" className="inline-flex min-h-6 items-center hover:text-cyan-300">+91-9669509950</a>
                </div>
              </div>
              <div className="pt-2 border-t border-line/80 text-[11px] font-mono space-y-1">
                <div>
                  <span className="text-muted">Hub: </span>
                  <a href="mailto:info@nasven.com" className="text-cyan-300 underline underline-offset-2 hover:no-underline">info@nasven.com</a>
                </div>
                <div>
                  <span className="text-muted">Parent: </span>
                  <a href="mailto:info@navasanganakah.com" className="text-cyan-300 underline underline-offset-2 hover:no-underline">info@navasanganakah.com</a>
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: Ecosystem */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-text-soft mb-4">Ecosystem</h3>
            <ul className="space-y-1 text-xs sm:text-sm">
              <li>
                <a href="https://astrology.nasven.com" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Nasven Astrology
                </a>
              </li>
              <li>
                <a href="https://www.yagyaashram.com" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Yagya Ashram
                </a>
              </li>
              <li>
                <a href="https://vartalekh.in" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Vartalekh
                </a>
              </li>
              <li>
                <a href="#ecosystem" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  AI &amp; Computational Engines
                </a>
              </li>
              <li>
                <a href="#pricing" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Engagements &amp; Pricing
                </a>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={onOpenSSO}
                  className="inline-flex min-h-6 items-center text-cyan-400 hover:text-cyan-300 font-medium transition-colors text-left"
                >
                  NASVEN Account Login →
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Identity & Heritage */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-text-soft mb-4">Roots &amp; Heritage</h3>
            <ul className="space-y-1 text-xs sm:text-sm">
              <li>
                <a href="#identity" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Sanskrit Roots (Nas &amp; Ven)
                </a>
              </li>
              <li>
                <button 
                  type="button" 
                  onClick={onOpenVision}
                  className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors text-left"
                >
                  Vision Statement
                </button>
              </li>
              <li>
                <a href="#infrastructure" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Edge Infrastructure
                </a>
              </li>
              <li>
                <a href="#contact" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Research Collaboration
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal & Policy (Crucial links requested) */}
          <div>
            <h3 className="text-xs font-mono uppercase tracking-widest text-text-soft mb-4">Governance &amp; Legal</h3>
            <ul className="space-y-1 text-xs sm:text-sm">
              <li>
                <a href="/legal/privacy" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/astrology-offline/privacy-policy" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  App Privacy Policy
                </a>
              </li>
              <li>
                <a href="/legal/terms" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Terms of Service
                </a>
              </li>
              <li>
                <a href="/legal/refund" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Refund &amp; Cancellation
                </a>
              </li>
              <li>
                <a href="/legal/cookies" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Cookie Policy
                </a>
              </li>
              <li>
                <a href="/legal/disclosures" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Legal Disclosures
                </a>
              </li>
              <li>
                <a href="/legal/grievance" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Grievance Officer
                </a>
              </li>
              <li>
                <a href="#contact" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Contact Office
                </a>
              </li>
              <li>
                <a href="/legal/governance" className="inline-flex min-h-6 items-center hover:text-cyan-300 transition-colors">
                  Corporate Charter
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Mandatory compliance disclaimer — every page must carry it (handbook §5.1) */}
        <div className="pt-8 border-t border-line/60">
          <GlobalDisclaimer className="max-w-4xl text-justify" />
        </div>

        {/* Bottom Part: Exact Copyright Requirement */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="text-muted text-center sm:text-left">
            <span>© 2026 </span>
            <span className="whitespace-nowrap font-bold text-cyan-300 inline-block">
              NavaSanganakah Multiventures (OPC) Private Limited
            </span>
            <span>. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="hidden sm:inline">Engineered with high precision</span>
            <span className="hidden sm:inline">•</span>
            <button
              id="scroll-to-top-btn"
              type="button"
              onClick={scrollToTop}
              className="p-2 rounded-lg bg-surface hover:bg-line text-text-soft hover:text-foreground transition-colors flex items-center gap-1 cursor-pointer"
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
