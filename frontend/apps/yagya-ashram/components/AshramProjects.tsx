'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Flagship Ashram Projects
 */

import React from 'react';
import { BookOpen, Heart, Utensils, Compass, ArrowRight } from 'lucide-react';

interface AshramProjectsProps {
  onOpenDonation: () => void;
}

export function AshramProjects({ onOpenDonation }: AshramProjectsProps) {
  const projects = [
    {
      id: 'gurukul',
      title: 'आदित्य वेद पाठशाला एवं गुरुकुल',
      subtitle: 'सनातन वैदिक ऋचाओं एवं संहिताओं का संरक्षण',
      desc: 'शुक्ल यजुर्वेद, सामवेद, वेदांग एवं वैदिक कर्मकांड का पारंपरिक गुरु-शिष्य परंपरा में नि:शुल्क अध्यापन। बटुकों को आवास, भोजन व संस्कार प्रदान किए जाते हैं।',
      icon: BookOpen,
      metric: '२५+ बटुक अध्ययनरत',
      accent: 'border-amber-500/30 text-amber-400',
    },
    {
      id: 'goshala',
      title: 'सुरभि कामधेनु गोशाला',
      subtitle: 'भारतीय देशी गोवंश का नित्य संरक्षण व संवर्धन',
      desc: 'आश्रम परिसर में १०० से अधिक देशी गिर, साहीवाल व थारपारकर गोवंश की निःस्वार्थ सेवा। यज्ञ हेतु शुद्ध गोघृत एवं पंचगव्य का निर्माण केवल यहीं से होता है।',
      icon: Heart,
      metric: '१००+ गोवंश संपदा',
      accent: 'border-emerald-500/30 text-emerald-400',
    },
    {
      id: 'annakshetra',
      title: 'नित्य अन्नपूर्णा महाप्रसाद क्षेत्र',
      subtitle: 'साधु, संन्यासी एवं आगंतुक भक्तों हेतु अखंड भंडारा',
      desc: 'माता अन्नपूर्णा की कृपा से आश्रम में पधारने वाले प्रत्येक साधक, आगंतुक एवं निर्धन बंधुओं हेतु प्रतिदिन दो समय शुद्ध, सात्विक एवं पौष्टिक महाप्रसाद की व्यवस्था।',
      icon: Utensils,
      metric: '५००+ थाल नित्य प्रसाद',
      accent: 'border-orange-500/30 text-orange-400',
    },
    {
      id: 'sadhana',
      title: 'साधना, स्वाध्याय एवं योग कुटीर',
      subtitle: 'आत्म-कल्याण एवं मानसिक शांति का एकांत केंद्र',
      desc: 'कोलाहल से मुक्त प्राकृतिक परिवेश में ध्यान, गायत्री पुरश्चरण, प्राणायाम एवं वैदिक दर्शन पर मनन-चिंतन हेतु साधकों के लिए आरक्षित पावन कुटीर व्यवस्था।',
      icon: Compass,
      metric: 'प्राकृतिक शांत तपोभूमि',
      accent: 'border-sky-500/30 text-sky-400',
    },
  ];

  return (
    <section id="projects" className="py-20 bg-[#080c16] relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-amber-400 block mb-2">
              • सेवा परमो धर्मः •
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
              आश्रम के स्थायी सेवा प्रकल्प
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            यज्ञ आश्रम केवल एक धार्मिक स्थल नहीं, अपितु समाज-सेवा, वेद-विद्या संरक्षण एवं
            गोसेवा का जाग्रत आध्यात्मिक केंद्र है।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="rounded-2xl bg-[#090e1c] border border-slate-800/90 hover:border-amber-500/40 p-7 flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-xl group"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center group-hover:scale-110 transition">
                      <Icon className={`w-6 h-6 ${p.accent}`} />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300">
                      {p.metric}
                    </span>
                  </div>

                  <h3 className="font-serif text-xl font-bold text-slate-100 mb-1 group-hover:text-amber-300 transition">
                    {p.title}
                  </h3>
                  <p className="text-xs font-medium text-amber-200/70 mb-3">{p.subtitle}</p>

                  <p className="text-xs text-slate-300 leading-relaxed font-sans mb-6">
                    {p.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">आश्रम प्रत्यक्ष प्रकल्प</span>
                  <button
                    onClick={onOpenDonation}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 transition cursor-pointer"
                  >
                    <span>प्रकल्प में सहयोग दें</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
