'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Ashram Darshan & Sacred Pilgrimage Grounds
 */

import React from 'react';
import { Eye, Flame, Heart, BookOpen, Utensils, Trees, Compass, type LucideIcon } from 'lucide-react';

interface DarshanItem {
  id: string;
  name: string;
  subtitle: string;
  desc: string;
  icon: LucideIcon;
  metric: string;
  tag: string;
}

const DARSHAN_ITEMS: DarshanItem[] = [
  {
    id: 'yagyashala',
    name: 'भव्य मुख्य यज्ञशाला',
    subtitle: 'अखण्ड नित्य अग्निहोत्र का सिद्ध स्थल',
    desc: 'शास्त्रोक्त वास्तु-सम्मत अष्टकोणीय यज्ञशाला, जहाँ शास्त्रसम्मत ताम्र व ईंटों के कुण्डों में नित्य आहुतियां अर्पित होती हैं।',
    icon: Flame,
    metric: 'नित्य अग्नि जाग्रत',
    tag: 'सिद्ध तपोभूमि',
  },
  {
    id: 'goshala',
    name: 'सुरभि कामधेनु गोशाला',
    subtitle: '१००+ देशी गोवंश की ममतामयी सेवा',
    desc: 'गिर, साहीवाल एवं मालवी नस्ल के गोवंश का प्राकृतिक संवर्धन। यज्ञ का संपूर्ण घृत एवं बटुकों का दुग्ध यहीं से प्राप्त होता है।',
    icon: Heart,
    metric: '१००+ गोमाता',
    tag: 'गो-संवर्धन',
  },
  {
    id: 'gurukul',
    name: 'आदित्य वेद गुरुकुल',
    subtitle: 'वेद-वेदांग एवं संस्कार शिक्षण पीठ',
    desc: 'निःशुल्क आवासीय वैदिक पाठशाला, जहाँ बटुक बाल्यकाल से ही यजुर्वेद, सामवेद एवं कर्मकांड का गुरुमुख से अध्ययन करते हैं।',
    icon: BookOpen,
    metric: '२५+ बटुक',
    tag: 'वेद रक्षण',
  },
  {
    id: 'annakshetra',
    name: 'माँ अन्नपूर्णा महाप्रसाद क्षेत्र',
    subtitle: 'अखण्ड भंडारा व साधु सेवा भवन',
    desc: 'आश्रम में पधारने वाले प्रत्येक भक्त, साधक व निर्धन हेतु नित्य दो समय का शुद्ध, सात्विक एवं पौष्टिक महाप्रसाद।',
    icon: Utensils,
    metric: '५००+ नित्य थाल',
    tag: 'अन्नदानम्',
  },
  {
    id: 'sadhana',
    name: 'साधना कुटीर व तपोवन',
    subtitle: 'एकांत ध्यान व जप हेतु आरक्षित वाटिका',
    desc: 'कोलाहल से दूर प्राकृतिक वृक्षों की छाया में साधकों के लिए आरक्षित कुटीर, जहाँ गायत्री पुरश्चरण व ध्यान किया जा सकता है।',
    icon: Compass,
    metric: 'एकांत शांति',
    tag: 'आत्म कल्याण',
  },
  {
    id: 'aushadhi',
    name: 'वैदिक औषधीय वाटिका',
    subtitle: 'यज्ञ समिधा एवं दुर्लभ जड़ी-बूटियाँ',
    desc: 'तुलसी, गिलोय, शमी, ढाक, बेलपत्र एवं कल्पवृक्ष का हरा-भरा उपवन, जिसका उपयोग यज्ञ हविष्य व प्राकृतिक चिकित्सा में होता है।',
    icon: Trees,
    metric: '५०+ दिव्य वनस्पति',
    tag: 'पर्यावरण शुद्धि',
  },
];

export function AshramDarshan() {
  return (
    <section id="darshan" className="py-20 bg-[#070b14] relative border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-semibold">
            <Eye className="w-3.5 h-3.5" />
            <span>पावन आश्रम दर्शन</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            आश्रम तीर्थ परिसर एवं प्रकल्प दर्शन
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            सुठालिया (राजगढ़, म.प्र.) स्थित पावन तपोभूमि, जहाँ वैदिक सनातन धर्म के समस्त अंग
            सजीव रूप में विद्यमान हैं।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {DARSHAN_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[#090e1c] border border-slate-800 hover:border-amber-500/40 p-6 flex flex-col justify-between transition hover:-translate-y-1 hover:shadow-2xl hover:shadow-amber-500/5 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 group-hover:bg-amber-500 group-hover:text-black transition">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                      {item.tag}
                    </span>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-slate-100 mb-1 group-hover:text-amber-300 transition">
                    {item.name}
                  </h3>
                  <p className="text-xs text-amber-200/70 mb-3">{item.subtitle}</p>

                  <p className="text-xs text-slate-300 leading-relaxed font-sans mb-4">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-emerald-400 font-bold">{item.metric}</span>
                  <span className="text-[10px] text-slate-400">आश्रम प्रत्यक्ष प्रकल्प</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

