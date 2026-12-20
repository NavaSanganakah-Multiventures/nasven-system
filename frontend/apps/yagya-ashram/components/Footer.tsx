'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Divine Footer & Contact
 */

import React from 'react';
import { Flame, MapPin, Mail } from 'lucide-react';
import { toHindiDigits } from '@/lib/panchang-calc';
import { COMPANY_IDENTITY, GLOBAL_FOOTER_DISCLAIMER, LEGAL_LINKS } from '@/lib/disclaimers';

export function Footer() {
  return (
    <footer id="contact" className="bg-background border-t border-line pt-16 pb-12 text-muted text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-12 border-b border-line">
          {/* Col 1: Ashram Brand */}
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2 text-foreground font-serif text-lg font-bold">
              <div className="w-8 h-8 rounded-xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                <Flame className="w-4 h-4" />
              </div>
              <span>यज्ञ आश्रम</span>
            </div>
            <p className="text-muted leading-relaxed text-[11px]">
              वैदिक सनातन परंपरा, नित्य अग्निहोत्र, गोसंरक्षण एवं वेद-वेदांग के संवर्धन को समर्पित संप्रभु आध्यात्मिक धाम।
            </p>
            <p className="font-serif text-[11px] text-amber-300/80 italic">
              “सत्यमेव जयते नानृतं सत्येन पन्था विततो देवयानः”
            </p>
          </div>

          {/* Col 2: Fast Links */}
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-bold text-foreground">पावन अनुष्ठान</h3>
            <ul className="space-y-1 text-[11px]">
              <li><a href="#services" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">नित्य दैनिक अग्निहोत्र</a></li>
              <li><a href="#services" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">महामृत्युंजय महायज्ञ</a></li>
              <li><a href="#services" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">नवग्रह शांति महायज्ञ</a></li>
              <li><a href="#services" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">श्री सूक्त लक्ष्मी महायज्ञ</a></li>
              <li><a href="#services" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">दुर्गा शतचंडी महायज्ञ</a></li>
            </ul>
          </div>

          {/* Col 3: Ashram Seva & Shastra */}
          <div className="space-y-2">
            <h3 className="font-serif text-sm font-bold text-foreground">आश्रम सेवा व शास्त्र</h3>
            <ul className="space-y-1 text-[11px]">
              <li><a href="#projects" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">आदित्य वेद पाठशाला</a></li>
              <li><a href="#projects" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">सुरभि कामधेनु गोशाला</a></li>
              <li><a href="#shiksha" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">वैदिक शिक्षा संकाय</a></li>
              <li><a href="#panchang" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">दैनिक पंचांग व मुहूर्त</a></li>
              <li><a href="#faq" className="inline-flex min-h-6 items-center hover:text-amber-400 transition">यज्ञ जिज्ञासा एवं समाधान</a></li>
            </ul>
          </div>

          {/* Col 4: Corporate Address */}
          <div className="space-y-2 text-[11px]">
            <h3 className="font-serif text-sm font-bold text-foreground">पंजीकृत कार्यालय व संपर्क</h3>
            <div className="flex items-start gap-2 text-muted">
              <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>
                केयर ऑफ धीरेंद्र त्रिपाठी, वार्ड नं. ०२, गिंदौरहाट, सुठालिया (ब्यावरा), जिला राजगढ़- ४६५६७७, मध्य प्रदेश, भारत।
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted pt-1">
              <Mail className="w-4 h-4 text-amber-500 shrink-0" />
              <a href={`mailto:${COMPANY_IDENTITY.email}`} className="hover:text-amber-400 transition">
                {COMPANY_IDENTITY.email}
              </a>
            </div>
            <div className="pt-2 text-[10px] font-mono text-muted space-y-0.5">
              <p>{COMPANY_IDENTITY.legalName}</p>
              <p>CIN: {COMPANY_IDENTITY.cin} | NIC: {COMPANY_IDENTITY.nic}</p>
              <p>PAN: {COMPANY_IDENTITY.pan} | TAN: {COMPANY_IDENTITY.tan}</p>
              <p>DPIIT Recognition: {COMPANY_IDENTITY.dpiit}</p>
            </div>
          </div>
        </div>

        {/* Legal Links & Shanti Mantra Strip */}
        <div className="py-5 border-b border-line flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px]">
          {LEGAL_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-soft hover:text-amber-400 transition"
            >
              {item.label}
            </a>
          ))}
        </div>

        <div className="py-5 text-center border-b border-line font-serif text-[11px] text-amber-200/70 tracking-wider">
          “ॐ द्यौः शान्तिरन्तरिक्षं शान्तिः पृथिवी शान्तिरापः शान्तिरोषधयः शान्तिः। वनस्पतयः शान्तिर्विश्वेदेवाः शान्तिर्ब्रह्म शान्तिः सर्वं शान्तिः शान्तिरेव शान्तिः सा मा शान्तिरेधि॥ ॐ शान्तिः शान्तिः शान्तिः॥”
        </div>

        {/* Mandatory Authoritative Global Disclaimer */}
        <div
          id="global-disclaimer"
          role="note"
          aria-label="वैधानिक अस्वीकरण (Legal Disclaimer)"
          className="mt-6 rounded-xl border border-line bg-background/70 p-4 text-[11px] leading-relaxed text-muted"
        >
          {GLOBAL_FOOTER_DISCLAIMER}
        </div>

        {/* Bottom Rights */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[10px] text-muted">
          <p>© {toHindiDigits(new Date().getFullYear())} यज्ञ आश्रम • {COMPANY_IDENTITY.legalName}। सर्वाधिकार सुरक्षित।</p>
          <div className="flex items-center gap-4">
            <span className="text-amber-400/80">संस्थापक व निदेशक: आचार्य पंडित धीरेंद्र त्रिपाठी जी</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
