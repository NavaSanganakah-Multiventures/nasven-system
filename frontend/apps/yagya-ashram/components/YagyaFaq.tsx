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
    q: 'नित्य दैनिक अग्निहोत्र के क्या आध्यात्मिक व वैज्ञानिक लाभ हैं?',
    a: 'अग्निहोत्र वेदोक्त नित्य कर्म है। वैज्ञानिक दृष्टि से देशी गाय के घी, अक्षत एवं समिधा के दहन से उत्पन्न फॉर्मेलडिहाइड व एथिलीन ऑक्साइड गैसें वातावरण के विषाणुओं का नाश करती हैं। आध्यात्मिक दृष्टि से यह पञ्चमहायज्ञों में श्रेष्ठतम देवयज्ञ है, जिससे गृह में शांति, सकारात्मक ऊर्जा और कुल-कल्याण की प्राप्ति होती है।',
    ref: 'यजुर्वेद ३.१-३ • शतपथ ब्राह्मण',
  },
  {
    q: 'ऑनलाइन संकल्प द्वारा आश्रम में यज्ञ कराने की क्या शास्त्रीय प्रामाणिकता है?',
    a: 'शास्त्रों में "प्रतिनिधि विधान" का स्पष्ट उल्लेख है। जब यजमान दूर देश अथवा परिस्थिति वश प्रत्यक्ष उपस्थित नहीं हो पाता, तब वेदज्ञ ब्राह्मण यजमान के नाम, गोत्र, नक्षत्र व राशि का उच्चारण कर संकल्प ग्रहण करते हैं। संकल्पित आहुति का संपूर्ण फल यजमान को ही प्राप्त होता है।',
    ref: 'आश्वलायन गृह्यसूत्र • कात्यायन श्रौतसूत्र',
  },
  {
    q: 'अग्निवास विचार क्यों आवश्यक है और इसके क्या नियम हैं?',
    a: 'यज्ञ-हवन केवल तभी अभीष्ट फल देता है जब अग्नि का वास पृथ्वी पर हो। शास्त्रानुसार (तिथि + वार + १) को ४ से विभाजित किया जाता है। शेष ० अथवा ३ आने पर अग्नि पृथ्वी पर होती है (सर्वसिद्धिदायक)। शेष १ आने पर पाताल तथा २ आने पर स्वर्ग में होती है। नित्य अग्निहोत्र हेतु अग्निवास का विचार नहीं होता, किंतु विशेष अनुष्ठान हेतु यह अनिवार्य है।',
    ref: 'मुहूर्त चिंतामणि • संस्कार भास्कर',
  },
  {
    q: 'यज्ञ के उपरांत रक्षासूत्र एवं भस्म (प्रसाद) कैसे प्राप्त होता है?',
    a: 'संकल्प पूर्ण होने के उपरांत आश्रम द्वारा अभिमंत्रित पावन रक्षासूत्र, यज्ञ भस्म एवं महाप्रसाद आपके पंजीकृत डाक पते पर स्पीड पोस्ट / कूरियर द्वारा प्रेषित किया जाता है। साथ ही संकल्प का वीडियो / छायाचित्र WhatsApp पर साझा किया जाता है।',
    ref: 'आश्रम सेवा विधान',
  },
  {
    q: 'आश्रम में आकर प्रत्यक्ष यज्ञ में सम्मिलित होने की क्या व्यवस्था है?',
    a: 'प्रत्येक सनातनधर्मी भक्त आश्रम परिसर (सुठालिया, राजगढ़, म.प्र.) में सादर आमंत्रित हैं। यहाँ साधकों हेतु निःशुल्क ठहरने, साधना कुटीर एवं अन्नपूर्णा महाप्रसाद की सात्विक व्यवस्था है। आगमन से पूर्व संपर्क नंबर पर पूर्व-सूचना अवश्य दें।',
    ref: 'अतिथि देवो भव',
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
    <section id="faq" className="py-20 bg-[#080c16] relative border-t border-slate-800">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>जिज्ञासा एवं समाधान</span>
          </div>
          <h2 className="text-balance font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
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
                className="rounded-2xl bg-[#090e1c] border border-slate-800 overflow-hidden transition"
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
                  <div id={`faq-panel-${idx}`} className="px-5 pb-5 pt-1 text-xs sm:text-sm text-slate-300 leading-relaxed font-sans border-t border-slate-800/60 bg-black/20">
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

