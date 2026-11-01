'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Yagya & Anushthan Services
 */

import React from 'react';
import { Flame, ShieldCheck, Sun, Moon, Sparkles, HeartPulse, CheckCircle2 } from 'lucide-react';

export interface YagyaServiceItem {
  id: string;
  name: string;
  tagline: string;
  shloka: string;
  description: string;
  benefits: string[];
  icon: any;
  samagri: string;
}

export const YAGYA_SERVICES: YagyaServiceItem[] = [
  {
    id: 'agnihotra',
    name: 'नित्य दैनिक अग्निहोत्र',
    tagline: 'गृह-शांति व पर्यावरण शुद्धि का श्रेष्ठतम साधन',
    shloka: 'अग्नये स्वाहा इदं अग्नये न मम। प्रजापतये स्वाहा इदं प्रजापतये न मम॥',
    description: 'सूर्योदय एवं सूर्यास्त के समय गाय के शुद्ध घृत, अक्षत एवं समिधा द्वारा संपन्न वैदिक हविष्य।',
    benefits: ['गृह में सकारात्मक ऊर्जा का संचार', 'वातावरण से विषाक्तता का नाश', 'मानसिक शांति व तनाव मुक्ति'],
    icon: Flame,
    samagri: 'देशी गाय का घृत, पलाश/आम की समिधा, अक्षत, गुग्गल',
  },
  {
    id: 'mahamrityunjaya',
    name: 'महामृत्युंजय महायज्ञ',
    tagline: 'असाध्य रोग निवारण व दीर्घायु प्रदायक अनुष्ठान',
    shloka: 'त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
    description: 'भगवान शिव के महामृत्युंजय मंत्र के सवा लाख या एकादश सहस्र जप के साथ पूर्ण आहुति महायज्ञ।',
    benefits: ['अकाल मृत्यु भय से मुक्ति', 'गंभीर व्याधि एवं रोगों में शांति', 'स्वास्थ्य एवं जीवन-शक्ति में वृद्धि'],
    icon: HeartPulse,
    samagri: 'दूर्वा, गिलोय, काले तिल, शुद्ध घृत, बेलपत्र',
  },
  {
    id: 'navgrah',
    name: 'नवग्रह शांति महायज्ञ',
    tagline: 'ग्रह दोष निवारण व जीवन में अनुकूलता',
    shloka: 'ब्रह्मा मुरारिस्त्रिपुरान्तकारी भानुः शशी भूमिसुतो बुधश्च। गुरुश्च शुक्रः शनिराहुकेतवः...',
    description: 'सूर्य से लेकर केतु तक नौ ग्रहों की प्रसन्नता हेतु वैदिक मंत्रों से समिधा व हविष्य आहुति।',
    benefits: ['दशा-अंतर्दशा के कुप्रभावों से मुक्ति', 'व्यापार व आजीविका में उन्नति', 'पारिवारिक सुख व सौहार्द'],
    icon: Sun,
    samagri: 'अर्क, ढाक, खैर, अपामार्ग, पीपल, गूलर, शमी, दूर्वा, कुश समिधा',
  },
  {
    id: 'gayatri',
    name: 'गायत्री महायज्ञ एवं दीक्षा',
    tagline: 'मेधा, आत्मबल एवं दिव्य चेतना का जागरण',
    shloka: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
    description: 'वेदमाता गायत्री के पावन मंत्रों द्वारा आत्मशुद्धि, संस्कार एवं ज्ञान की प्राप्ति का महायज्ञ।',
    benefits: ['बुद्धि एवं विवेक का परिष्कार', 'पापों एवं संस्कारों का क्षय', 'आत्मिक ऊर्जा व आत्मबल संवर्धन'],
    icon: Sparkles,
    samagri: 'कमलगट्टा, केसर, कस्तूरी, अष्टगंध, शुद्ध गोघृत',
  },
  {
    id: 'rudrabhishek',
    name: 'एकादश रुद्राभिषेक व यज्ञ',
    tagline: 'महादेव की कृपा से सर्व-बाधा विमुक्ति',
    shloka: 'नमस्ते रुद्र मन्यव उतो त इषवे नमः। बाहुभ्यामुत ते नमः॥',
    description: 'रुद्राष्टाध्यायी के वैदिक मन्त्रोच्चार सहित पञ्चामृत अभिषेक एवं महारुद्र आहुति क्रम।',
    benefits: ['सर्व शत्रु व भय का शमन', 'मनोवांछित कामनाओं की पूर्ति', 'अलौकिक शिवानुग्रह की प्राप्ति'],
    icon: ShieldCheck,
    samagri: 'दुग्ध, मधु, इक्षुरस, भस्म, श्वेत चंदन, आक के पुष्प',
  },
  {
    id: 'pitrushanti',
    name: 'पितृ शांति एवं कालसर्प यज्ञ',
    tagline: 'पूर्वजों का आशीर्वाद एवं कुल-वंश वृद्धि',
    shloka: 'ॐ देवताभ्यः पितृभ्यश्च महायोगिभ्य एव च। नमः स्वाहायै स्वधायै नित्यमेव नमो नमः॥',
    description: 'पितृ ऋण मुक्ति, अतृप्त आत्माओं की सद्गति एवं कालसर्प दोष शमन हेतु विशेष विधि-विधान।',
    benefits: ['पितरों का दिव्य आशीष', 'संतान एवं वंश वृद्धि में आने वाली बाधाओं का शमन', 'गृह-क्लेश की समाप्ति'],
    icon: Moon,
    samagri: 'जौ, काले तिल, कश, दक्षिणाभिमुख आहुति द्रव्य',
  },
];

interface YagyaServicesProps {
  onSelectYagya: (yagyaId: string) => void;
}

export function YagyaServices({ onSelectYagya }: YagyaServicesProps) {
  return (
    <section id="services" className="py-20 bg-[#070b14] border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" />
            <span>शास्त्रीय वैदिक विधान</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            प्रमुख वैदिक यज्ञ एवं अनुष्ठान
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            शास्त्रोक्त विधि, शुद्ध वैदिक समिधा, एवं निष्णात वैदिक आचार्यों द्वारा आश्रम में
            संपन्न होने वाले प्रमुख महायज्ञ।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {YAGYA_SERVICES.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className="rounded-2xl bg-[#090e1c] border border-slate-800 hover:border-amber-500/40 p-6 flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-amber-500/5 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:bg-amber-500 group-hover:text-black transition">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                      वैदिक संकल्प
                    </span>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-slate-100 mb-1 group-hover:text-amber-300 transition">
                    {s.name}
                  </h3>
                  <p className="text-xs text-amber-200/70 mb-3">{s.tagline}</p>

                  <div className="p-3 rounded-xl bg-black/40 border border-slate-800/80 mb-4 font-serif text-[11px] text-amber-100/80 italic leading-relaxed">
                    {s.shloka}
                  </div>

                  <p className="text-xs text-slate-300 mb-4 leading-relaxed font-sans">
                    {s.description}
                  </p>

                  <div className="space-y-1.5 mb-4">
                    <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">अनुष्ठान फल एवं लाभ:</p>
                    {s.benefits.map((b, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-xs text-slate-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
                  <div className="text-[10px] text-slate-400">
                    <span className="block font-semibold text-slate-300">प्रधान समिधा:</span>
                    <span className="truncate block max-w-[140px]">{s.samagri}</span>
                  </div>
                  <button
                    onClick={() => onSelectYagya(s.id)}
                    className="px-4 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/30 text-xs font-bold transition cursor-pointer"
                  >
                    संकल्प बुक करें →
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
