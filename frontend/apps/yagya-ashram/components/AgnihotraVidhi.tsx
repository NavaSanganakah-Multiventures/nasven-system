'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Daily Agnihotra Vidhi & Mantras
 */

import React, { useState } from 'react';
import { Flame, Sun, Moon, CheckCircle2, BookOpen } from 'lucide-react';

export function AgnihotraVidhi() {
  const [activeTab, setActiveTab] = useState<'pratah' | 'sayam'>('pratah');

  const samagriList = [
    { name: 'ताम्र पिरामिड कुण्ड', desc: 'उल्टा पिरामिड आकार जो ऊर्जा को केंद्रित करता है।' },
    { name: 'देशी गोमय समिधा', desc: 'सूर्य की धूप में सूखे शुद्ध देशी गाय के कंडे।' },
    { name: 'शुद्ध देशी गोघृत', desc: 'वैदिक बिलौना विधि से निर्मित देशी गाय का शुद्ध घी।' },
    { name: 'अक्षत (अखंडित चावल)', desc: 'बिना टूटे दो चुटकी शुद्ध साबुत चावल के दाने।' },
  ];

  return (
    <section id="vidhi" className="py-20 bg-gradient-to-b from-background via-surface-2 to-background relative border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-orange-600/10 border border-orange-500/30 text-orange-400 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5" />
            <span>ऋग्वेदोक्त नित्य कर्म</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-foreground tracking-wide">
            नित्य दैनिक अग्निहोत्र विधि एवं मन्त्र
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            सूर्योदय एवं सूर्यास्त के संधि-काल में केवल १० मिनट का यह नित्य देवयज्ञ आपके गृह
            के वातावरण में शांति, एकाग्रता एवं सात्विक चेतना जागृत करता है।
          </p>
        </div>

        {/* 2 Big Pillars: Samagri & Mantras */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-12">
          {/* Left: 4 Sacred Ingredients */}
          <div className="lg:col-span-5 rounded-3xl bg-surface border border-amber-500/20 p-6 sm:p-8 shadow-xl">
            <div className="flex items-center gap-2 mb-6 text-amber-400">
              <BookOpen className="w-5 h-5" />
              <h3 className="font-serif text-xl font-bold text-foreground">अग्निहोत्र आवश्यक सामग्री</h3>
            </div>
            <div className="space-y-4">
              {samagriList.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-900/40 border border-slate-800/80">
                  <div className="w-7 h-7 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 font-mono text-xs font-bold mt-0.5">
                    {idx + 1}
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-bold text-slate-100">{item.name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200/90 leading-relaxed font-sans">
              <span className="font-bold text-amber-300 block mb-1">विशेष ध्यातव्य:</span>
              अग्नि प्रज्वलन हेतु कपूर अथवा गोघृत में डूबी समिधा का ही प्रयोग करें। कृत्रिम तेल, माचिस की तीली का गंधक अथवा प्लास्टिक कभी न डालें।
            </div>
          </div>

          {/* Right: Pratah & Sayam Mantras */}
          <div className="lg:col-span-7 rounded-3xl bg-surface border border-amber-500/30 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            {/* Tab Switcher */}
            <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-900/80 border border-slate-800 mb-6">
              <button
                onClick={() => setActiveTab('pratah')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  activeTab === 'pratah'
                    ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-accent-contrast shadow-lg shadow-orange-600/30'
                    : 'text-slate-300 hover:text-foreground'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>प्रातःकालीन अग्निहोत्र मन्त्र</span>
              </button>
              <button
                onClick={() => setActiveTab('sayam')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  activeTab === 'sayam'
                    ? 'bg-gradient-to-r from-sky-600 to-amber-500 text-accent-contrast shadow-lg shadow-sky-600/30'
                    : 'text-slate-300 hover:text-foreground'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>सायंकालीन अग्निहोत्र मन्त्र</span>
              </button>
            </div>

            {activeTab === 'pratah' ? (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-background/40 border border-amber-500/30">
                  <span className="text-[10px] font-mono uppercase text-amber-400 block mb-2">प्रथम आहुति मन्त्र (सूर्योदय के क्षण):</span>
                  <p className="font-serif text-base sm:text-lg text-amber-200 leading-relaxed font-bold">
                    “ॐ सूर्याय स्वाहा, सूर्याय इदं न मम॥”
                  </p>
                  <p className="text-xs text-slate-400 mt-2 font-sans">
                    (सूर्यदेव को यह हविष्य अर्पित है, यह मेरा नहीं है। समर्पण भाव से घृत-मिश्रित अक्षत आहुति दें।)
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-background/40 border border-amber-500/30">
                  <span className="text-[10px] font-mono uppercase text-amber-400 block mb-2">द्वितीय आहुति मन्त्र:</span>
                  <p className="font-serif text-base sm:text-lg text-amber-200 leading-relaxed font-bold">
                    “ॐ प्रजापतये स्वाहा, प्रजापतये इदं न मम॥”
                  </p>
                  <p className="text-xs text-slate-400 mt-2 font-sans">
                    (सृष्टि के पालनकर्ता प्रजापति परमेश्वर को यह हविष्य अर्पित है, यह मेरा नहीं है।)
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-background/40 border border-sky-500/30">
                  <span className="text-[10px] font-mono uppercase text-sky-400 block mb-2">प्रथम आहुति मन्त्र (सूर्यास्त के क्षण):</span>
                  <p className="font-serif text-base sm:text-lg text-amber-200 leading-relaxed font-bold">
                    “ॐ अग्नये स्वाहा, अग्नये इदं न मम॥”
                  </p>
                  <p className="text-xs text-slate-400 mt-2 font-sans">
                    (पावक अग्निदेव को यह हविष्य अर्पित है, यह मेरा नहीं है।)
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-background/40 border border-sky-500/30">
                  <span className="text-[10px] font-mono uppercase text-sky-400 block mb-2">द्वितीय आहुति मन्त्र:</span>
                  <p className="font-serif text-base sm:text-lg text-amber-200 leading-relaxed font-bold">
                    “ॐ प्रजापतये स्वाहा, प्रजापतये इदं न मम॥”
                  </p>
                  <p className="text-xs text-slate-400 mt-2 font-sans">
                    (समस्त चराचर के स्वामी प्रजापति को यह हविष्य अर्पित है, यह मेरा नहीं है।)
                  </p>
                </div>
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>नित्य अग्निहोत्र से वास्तुदोष शमन</span>
              </span>
              <span className="font-mono text-[11px] text-amber-300">आहुति संख्या: २ आहुति नित्य</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

