'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Flagship Ashram Projects
 */

import React from 'react';
import { BookOpen, Heart, Utensils, Compass, ArrowRight } from 'lucide-react';

interface AshramProjectsProps {
  onOpenShiksha: () => void;
}

export function AshramProjects({ onOpenShiksha }: AshramProjectsProps) {
  const projects = [
    {
      id: 'gurukul',
      title: 'आदित्य वेद पाठशाला एवं गुरुकुल',
      subtitle: 'सनातन वैदिक ऋचाओं एवं संहिताओं का संरक्षण',
      desc: 'शुक्ल यजुर्वेद, सामवेद, वेदांग एवं वैदिक कर्मकांड का डिजिटल व पारंपरिक गुरु-शिष्य परंपरा के अंतर्गत शैक्षिक अध्ययन संकाय।',
      icon: BookOpen,
      metric: '२५+ बटुक अध्ययनरत',
      accent: 'border-amber-500/30 text-amber-400',
    },
    {
      id: 'goshala',
      title: 'सुरभि कामधेनु गोशाला',
      subtitle: 'भारतीय देशी गोवंश का नित्य संरक्षण व संवर्धन',
      desc: 'पारंपरिक भारतीय गोवंश संवर्धन, वैदिक पंचगव्य ज्ञान एवं शास्त्रीय अग्निहोत्र परंपरा के सांस्कृतिक संरक्षण से संबंधित अध्ययन प्रकल्प।',
      icon: Heart,
      metric: '१००+ गोवंश संपदा',
      accent: 'border-emerald-500/30 text-emerald-400',
    },
    {
      id: 'annakshetra',
      title: 'वैदिक संस्कार एवं शास्त्र अध्ययन',
      subtitle: 'षोडश संस्कार, वेदांग व सात्विक जीवन-दर्शन ज्ञानकोश',
      desc: 'वैदिक संस्कृति, मंत्रार्थ-बोध एवं सात्विक दिनचर्या के प्रामाणिक अध्ययन हेतु डिजिटल भारतीय ज्ञान परंपरा (IKS) प्रकल्प।',
      icon: Utensils,
      metric: 'षोडश संस्कार ज्ञान',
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
    <section id="projects" className="py-20 bg-background relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-amber-400 block mb-2">
              • भारतीय ज्ञान परंपरा (IKS) •
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
              वैदिक शिक्षा एवं सांस्कृतिक प्रकल्प
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md">
            वेद-वेदांग संरक्षण, गोसंवर्धन बोध तथा षोडश संस्कारों के शास्त्रीय एवं डिजिटल अध्ययन का संप्रभु ज्ञान केंद्र।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="rounded-2xl bg-surface border border-slate-800/90 hover:border-amber-500/40 p-7 flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-xl group"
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
                  <span className="text-[11px] text-slate-400">डिजिटल एवं शास्त्रीय प्रकल्प</span>
                  <button
                    onClick={onOpenShiksha}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 transition cursor-pointer"
                  >
                    <span>अध्ययन विवरण देखें</span>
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
