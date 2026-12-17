'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Yagya FAQs & Vedic Knowledge
 */

import React, { useState } from 'react';
import { HelpCircle, ChevronDown, Flame } from 'lucide-react';

interface FaqItem {
  q: string;
  a: string;
  ref?: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'नित्य दैनिक अग्निहोत्र के क्या सांस्कृतिक व आध्यात्मिक लाभ हैं?',
    a: 'अग्निहोत्र वेदोक्त नित्य कर्म है। सूर्योदय और सूर्यास्त के समय नियमित अनुशासन के साथ मंत्रोच्चार एवं आहुति का अभ्यास मन की एकाग्रता, कृतज्ञता भाव और गृह में सात्विक शांति की भावना जागृत करता है। यह केवल सांस्कृतिक एवं आध्यात्मिक अनुशीलन है, कोई चिकित्सीय उपचार नहीं।',
    ref: 'यजुर्वेद ३.१-३ • शतपथ ब्राह्मण',
  },
  {
    q: 'ऑनलाइन संकल्प एवं डिजिटल परामर्श की क्या शास्त्रीय पृष्ठभूमि है?',
    a: 'शास्त्रों में यजमान के नाम, गोत्र, नक्षत्र व राशि के साथ संकल्प उच्चारण का वर्णन मिलता है। यह पोर्टल उस पारंपरिक संकल्प प्रारूप, मंत्र-अर्थ एवं मुहूर्त गणना को डिजिटल शैक्षिक रूप में समझने व पंजीकृत करने की सुविधा प्रदान करता है।',
    ref: 'आश्वलायन गृह्यसूत्र • कात्यायन श्रौतसूत्र',
  },
  {
    q: 'अग्निवास विचार क्यों आवश्यक है और इसके क्या नियम हैं?',
    a: 'यज्ञ-हवन से पूर्व अग्निवास देखना पारंपरिक पञ्चाङ्ग पद्धति का अंग है। शास्त्रानुसार (तिथि + वार + १) को ४ से विभाजित किया जाता है। शेष ० अथवा ३ आने पर अग्नि का वास पृथ्वी, १ आने पर पाताल तथा २ आने पर स्वर्ग में माना जाता है। यह एक परंपरागत गणितीय पञ्चाङ्ग गणना है।',
    ref: 'मुहूर्त चिंतामणि • संस्कार भास्कर',
  },
  {
    q: 'ऑनलाइन संकल्प के उपरांत डिजिटल विवरण कैसे प्राप्त होता है?',
    a: 'संकल्प पंजीकरण पूर्ण होने के उपरांत आपका डिजिटल वैदिक संकल्प पत्र तुरंत स्क्रीन पर उपलब्ध होता है जिसे आप प्रिंट कर सकते हैं अथवा संदर्भ हेतु WhatsApp पर सहेज सकते हैं। यह पूर्णतः डिजिटल सॉफ्टवेयर एवं शैक्षिक सेवा है (कोई भौतिक डाक सामग्री प्रेषित नहीं की जाती)।',
    ref: 'डिजिटल पोर्टल नियम (NIC 62011)',
  },
  {
    q: 'यज्ञ आश्रम डिजिटल पोर्टल का उद्देश्य और संचालन किस प्रकार होता है?',
    a: 'यह पोर्टल नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड द्वारा वैदिक ज्ञान, षोडश संस्कार, अग्निहोत्र विधि और खगोलीय पञ्चाङ्ग के डिजिटल अध्ययन व सांस्कृतिक शोध हेतु संचालित किया जाता है।',
    ref: 'भारतीय ज्ञान परंपरा (IKS)',
  },
  {
    q: 'यज्ञ में किस प्रकार की समिधा एवं हविष्य का प्रयोग होता है?',
    a: 'आश्रम में शास्त्रोक्त शुद्धता का शत-प्रतिशत पालन होता है। केवल सुरभि गोशाला के गिर/देशी गोवंश का शुद्ध बिलौना घृत, आम/पलाश/शमी की पवित्र समिधा, भीमसेनी कपूर, गुग्गल, अगर-तगर, कमलगट्टा, कस्तूरी और औषधीय जड़ी-बूटियों का प्रयोग किया जाता है।',
    ref: 'चरक संहिता • हविष्य कल्प',
  },
];

export function YagyaFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFaq = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-20 bg-background relative border-t border-slate-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>जिज्ञासा एवं समाधान</span>
          </div>
          <h2 className="text-balance font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            यज्ञ-विज्ञान एवं शास्त्रीय जिज्ञासाएँ
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            वैदिक यज्ञ, अनुष्ठान विधि, अग्निवास और ऑनलाइन संकल्प से जुड़े सामान्य प्रश्नों के शास्त्रसम्मत उत्तर।
          </p>
        </div>

        <div className="space-y-3.5">
          {FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl bg-surface border border-slate-800 overflow-hidden transition"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${idx}`}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 hover:bg-slate-900/40 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <span className="font-serif text-sm sm:text-base font-bold text-slate-100">
                      {faq.q}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-amber-400 shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div id={`faq-panel-${idx}`} className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans border-t border-slate-800/60 bg-background/20">
                    <p className="mb-2.5">{faq.a}</p>
                    {faq.ref && (
                      <span className="inline-block px-2.5 py-1 rounded bg-amber-500/10 text-amber-300 text-[10px] font-mono border border-amber-500/20">
                        शास्त्र प्रमाण: {faq.ref}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

