'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Devotee Testimonials & Faith Experiences
 * Connects to core-api testimonials endpoint with canonical offline fallback.
 */

import React, { useState, useEffect } from 'react';
import { MessageSquareQuote, Star, MessageCircle } from 'lucide-react';
import { fetchYagyaTestimonials, type ApiTestimonial } from '../lib/api';

interface TestimonialItem {
  id?: string;
  name: string;
  location: string;
  yagya: string;
  quote: string;
  impact: string;
}

const CANONICAL_TESTIMONIALS: TestimonialItem[] = [
  {
    name: 'डॉ. आलोक शर्मा',
    location: 'भोपाल, म.प्र.',
    yagya: 'महामृत्युंजय महायज्ञ',
    quote: 'मेरे पूज्य पिताजी गंभीर स्वास्थ्य संकट में थे। आश्रम के आचार्यों द्वारा विधिपूर्वक सवा लाख महामृत्युंजय जप एवं दशांश हवन कराया गया। डॉक्टरों के आश्चर्य के बीच पिताजी स्वस्थ हुए। यह केवल भगवान शिव और पावन यज्ञ का प्रत्यक्ष चमत्कार है।',
    impact: 'आरोग्य एवं दीर्घायु लाभ',
  },
  {
    name: 'श्रीमती मीनाक्षी दुबे',
    location: 'इंदौर, म.प्र.',
    yagya: 'नित्य दैनिक अग्निहोत्र',
    quote: 'आश्रम से प्रेरणा लेकर हमने घर में नित्य प्रातः-सायं अग्निहोत्र प्रारंभ किया। केवल दो माह में घर का वातावरण पूर्णतः तनावमुक्त हो गया। बच्चों की एकाग्रता बढ़ी और गृह में अप्रतिम शांति का अनुभव हो रहा है।',
    impact: 'गृह-शांति व सकारात्मक ऊर्जा',
  },
  {
    name: 'श्री राजेश पाटीदार',
    location: 'उज्जैन, म.प्र.',
    yagya: 'श्री सूक्त एवं नवग्रह यज्ञ',
    quote: 'व्यापार में निरंतर आ रही अप्रत्याशित बाधाएं एवं भारी ऋण से हम व्यथित थे। आश्रम में श्री सूक्त महालक्ष्मी यज्ञ संपन्न होने के कुछ ही सप्ताह बाद बंद पड़े मार्ग खुल गए। आचार्यों की निष्ठा और शुद्धता अतुलनीय है।',
    impact: 'व्यापार वृद्धि एवं ऋण मुक्ति',
  },
  {
    name: 'श्री देवेन्द्र जोशी',
    location: 'दिल्ली',
    yagya: 'पितृ शांति एवं कालसर्प यज्ञ',
    quote: 'अनेक वर्षों से परिवार में अकारण क्लेश और कार्य में अवरोध बना हुआ था। आश्रम में शास्त्रोक्त विधि से पितृ शांति अनुष्ठान कराया। अब परिवार में सुख-शांति है और संतान सुख की प्राप्ति हुई है। आश्रम को कोटिशः प्रणाम।',
    impact: 'पितृ दोष शमन व कुल अभ्युदय',
  },
];

export function YajmanTestimonials() {
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>(CANONICAL_TESTIMONIALS);

  useEffect(() => {
    let active = true;
    fetchYagyaTestimonials()
      .then((data: ApiTestimonial[]) => {
        if (active && data.length > 0) {
          setTestimonials(
            data.map((t) => ({
              id: t.id,
              name: t.name,
              location: t.location,
              yagya: t.yagya_name,
              quote: t.quote,
              impact: t.impact,
            }))
          );
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleShareExperience = () => {
    const text = encodeURIComponent('नमस्ते आचार्य जी, मैं यज्ञ आश्रम से जुड़े अपने अनुभव व श्रद्धा-सुमन साझा करना चाहता हूँ...');
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <section id="testimonials" className="py-20 bg-[#080c16] relative border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <MessageSquareQuote className="w-3.5 h-3.5 text-amber-400" />
            <span>श्रद्धा एवं अनुभव</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            यजमान अनुभव एवं पावन संस्मरण
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            आश्रम में संपन्न वैदिक अनुष्ठानों एवं नित्य अग्निहोत्र द्वारा यजमानों को प्राप्त
            अलौकिक शांति एवं कल्याण के प्रत्यक्ष अनुभव।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {testimonials.map((t, idx) => (
            <div
              key={t.id || idx}
              className="rounded-2xl bg-[#090e1c] border border-slate-800 hover:border-amber-500/30 p-6 flex flex-col justify-between transition group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                    {t.impact}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed font-sans mb-6 italic">
                  “{t.quote}”
                </p>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                <div>
                  <h4 className="font-serif text-sm font-bold text-amber-300">{t.name}</h4>
                  <p className="text-[11px] text-slate-400">{t.location}</p>
                </div>
                <span className="text-[11px] font-serif text-orange-400/90 font-medium">
                  {t.yagya}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center">
          <button
            onClick={handleShareExperience}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 border border-amber-500/30 hover:border-amber-500/60 text-amber-300 text-xs font-bold transition cursor-pointer hover:bg-slate-800"
          >
            <MessageCircle className="w-4 h-4 text-emerald-400" />
            <span>आप भी अपना अनुभव साझा करें (WhatsApp)</span>
          </button>
        </div>
      </div>
    </section>
  );
}
