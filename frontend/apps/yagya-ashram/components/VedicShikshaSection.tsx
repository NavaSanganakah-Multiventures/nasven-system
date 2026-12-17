'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Digital Portal — Vedic Samskara & IKS Digital Knowledge Modules
 * Strictly educational & computational IKS portal (OPC NIC 62011 compliant — zero donations).
 */

import React from 'react';
import { BookOpen, Compass, Calculator, Sparkles, ArrowRight, ShieldCheck } from 'lucide-react';
import { COMPANY_IDENTITY } from '../lib/disclaimers';

interface VedicShikshaSectionProps {
  onOpenBooking: () => void;
}

const IKS_MODULES = [
  {
    title: 'षोडश संस्कार डिजिटल संहिता',
    subtitle: 'गृह्यसूत्र एवं संस्कार भास्कर आधारित अध्ययन',
    desc: 'गर्भाधान से अंत्येष्टि तक सोलह वैदिक संस्कारों की शास्त्रीय विधि, मंत्रार्थ एवं सांस्कृतिक पृष्ठभूमि का डिजिटल ज्ञानकोश।',
    tag: 'IKS डिजिटल संहिता',
    icon: BookOpen,
  },
  {
    title: 'अग्निहोत्र एवं वास्तु ज्यामिति',
    subtitle: 'ताम्र-कुण्ड मापन व दिशा-विन्यास सिद्धांत',
    desc: 'सूर्योदय-सूर्यास्त संधि-काल की खगोलीय गणना तथा वैदिक यज्ञ-शाला एवं ताम्र-कुण्ड के ज्यामितीय अनुपातों का वैज्ञानिक अध्ययन।',
    tag: 'खगोल व वास्तु',
    icon: Compass,
  },
  {
    title: 'मुहूर्त एवं अग्निवास पञ्चाङ्ग',
    subtitle: 'तिथि-वार-नक्षत्र गणितीय मॉडलिंग',
    desc: 'खगोलीय पञ्चाङ्ग पैरामीटर और पारंपरिक अग्निवास सूत्र ((तिथि + वार + १) mod ४) का शैक्षिक संगणकीय विश्लेषण।',
    tag: 'संगणकीय पञ्चाङ्ग',
    icon: Calculator,
  },
  {
    title: 'आदित्य अन्वेषण डिजिटल गुरुकुल',
    subtitle: 'वेद, उपनिषद् व षड्दर्शन स्वाध्याय',
    desc: 'ईश-केन-कठ-मुण्डकादि उपनिषदों, पाणिनीय व्याकरण तथा न्याय-वैशेषिक-सांख्य-योग दर्शन का संरचित ऑनलाइन स्वाध्याय।',
    tag: 'डिजिटल अध्ययन',
    icon: Sparkles,
  },
];

export function VedicShikshaSection({ onOpenBooking }: VedicShikshaSectionProps) {
  return (
    <section id="shiksha" className="py-20 bg-background border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>डिजिटल वेद-वेदांग एवं संस्कार अध्ययन</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            भारतीय ज्ञान परंपरा (IKS) डिजिटल संकाय
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            वेद-वेदांग, षोडश संस्कार, खगोलीय पञ्चाङ्ग एवं वैदिक जीवन-पद्धति के प्रामाणिक अध्ययन हेतु
            नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड द्वारा विकसित डिजिटल शोध एवं शैक्षिक मॉड्यूल।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
          {IKS_MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <div
                key={idx}
                className="p-5 rounded-2xl bg-surface border border-slate-800 hover:border-amber-500/40 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                      {mod.tag}
                    </span>
                  </div>
                  <h3 className="font-serif text-sm font-bold text-slate-100 mb-1">{mod.title}</h3>
                  <p className="text-[11px] text-amber-200/75 mb-2">{mod.subtitle}</p>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">{mod.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="max-w-3xl mx-auto rounded-3xl bg-gradient-to-br from-surface via-surface to-background border border-amber-500/30 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-serif text-xl font-bold text-foreground mb-1">
                डिजिटल स्वाध्याय एवं ऑनलाइन परामर्श पंजीकरण
              </h3>
              <p className="text-xs text-slate-300 font-sans">
                किसी भी वैदिक अनुष्ठान-विधि की शास्त्रीय जानकारी, मुहूर्त अध्ययन अथवा डिजिटल संकल्प पत्र हेतु आवेदन करें।
              </p>
            </div>
            <button
              onClick={onOpenBooking}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-accent-contrast font-bold text-xs shadow-lg transition cursor-pointer"
            >
              <span>परामर्श प्रपत्र खोलें</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="pt-4 border-t border-slate-800/80 flex items-start gap-2.5 text-[11px] text-slate-400 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-slate-300 font-semibold">
                {COMPANY_IDENTITY.legalName} (CIN: {COMPANY_IDENTITY.cin})
              </p>
              <p>
                यह पोर्टल पूर्णतः डिजिटल शैक्षिक एवं सांस्कृतिक शोध सेवा (NIC {COMPANY_IDENTITY.nic}) के अंतर्गत संचालित है। इस वेबसाइट पर किसी भी प्रकार का दान, चंदा अथवा 80G संग्रह नहीं किया जाता।
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
