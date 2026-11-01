'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Transparent Seva & Donation Section
 */

import React, { useState } from 'react';
import { HeartHandshake, ShieldCheck, QrCode, Building, Check, Copy } from 'lucide-react';

interface DonationSectionProps {
  isOpenModal?: boolean;
  onCloseModal?: () => void;
}

export function DonationSection({ isOpenModal, onCloseModal }: DonationSectionProps) {
  const [copied, setCopied] = useState(false);
  const upiId = 'info@navasanganakah.com';

  const copyUpi = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sewas = [
    { title: 'सुरभि गोमाता नित्य आहार सेवा', desc: 'गोवंश हेतु हरा चारा, भूसा, चोकर व औषध सेवा।', amount: '₹ ५०१ / गोमाता' },
    { title: 'वेद पाठशाला बटुक विद्यादान', desc: 'बटुकों के आवास, सात्विक भोजन, वस्त्र व ग्रंथ व्यवस्था।', amount: '₹ १,१०० / मास' },
    { title: 'अखंड यज्ञ हविष्य व गोघृत सेवा', desc: 'नित्य हवन हेतु देशी गाय का घृत, समिधा व जड़ी-बूटियाँ।', amount: '₹ २,१०० / आहुति' },
    { title: 'अन्नपूर्णा महाप्रसाद भंडारा', desc: 'साधु, संत एवं आगंतुक भक्तों हेतु एक समय का संपूर्ण भंडारा।', amount: '₹ ५,१०० / दिवस' },
  ];

  return (
    <section id="donation" className="py-20 bg-[#070b14] border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>पारदर्शी आश्रम सहयोग</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            पुण्य-संवर्धन एवं पावन आश्रम सेवा
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            शास्त्रानुसार यज्ञ, गोसेवा और वेद-विद्या के संवर्धन में अर्पित प्रत्येक पाई
            अक्षय पुण्य एवं कुल के अभ्युदय का कारण बनती है।
          </p>
        </div>

        {/* Seva Categories Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
          {sewas.map((s, idx) => (
            <div key={idx} className="rounded-2xl bg-[#090e1c] border border-slate-800 p-6 flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  पावन संकल्प
                </span>
                <h4 className="font-serif text-base font-bold text-slate-100 mt-3 mb-1.5">{s.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed font-sans">{s.desc}</p>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 font-mono">{s.amount}</span>
                <span className="text-[10px] text-slate-400">सहयोग सहयोगार्थ</span>
              </div>
            </div>
          ))}
        </div>

        {/* Corporate Trust & Sovereign Banking Banner */}
        <div className="max-w-3xl mx-auto rounded-3xl bg-[#090d18] border border-amber-500/30 p-6 sm:p-8 shadow-2xl">
          <div className="flex flex-col sm:flex-row items-center gap-6 justify-between">
            <div className="space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>१००% संप्रभु व पंजीकृत वैधानिक संस्थान</span>
              </div>
              <h3 className="font-serif text-xl font-bold text-white">
                नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                CIN: U62011MP2026OPC087708 • PAN: AAMCN2157L • TAN: BPLN09084F
              </p>
              <p className="text-[11px] text-slate-400">
                आधिकारिक ईमेल: info@navasanganakah.com • वार्ड नं. २, सुठालिया, राजगढ़ (म.प्र.)
              </p>
            </div>

            {/* Direct UPI Copy Action */}
            <div className="flex flex-col items-center p-4 rounded-2xl bg-black/50 border border-slate-800 shrink-0">
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-2">
                <QrCode className="w-6 h-6" />
              </div>
              <span className="text-[10px] font-mono text-slate-400 mb-1">आधिकारिक UPI ID:</span>
              <button
                onClick={copyUpi}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-500/40 text-amber-300 text-xs font-mono font-bold flex items-center gap-1.5 hover:bg-slate-800 transition cursor-pointer"
              >
                <span>{upiId}</span>
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
