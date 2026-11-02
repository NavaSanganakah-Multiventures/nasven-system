'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Transparent Seva & Donation Section
 * Seamlessly registers seva intents in core-api before initiating UPI payments.
 */

import React, { useState } from 'react';
import { HeartHandshake, ShieldCheck, QrCode, Check, Copy, ArrowUpRight } from 'lucide-react';
import { submitSevaDonation } from '../lib/api';

const SEWAS = [
  { title: 'सुरभि गोमाता नित्य आहार सेवा', desc: 'गोवंश हेतु हरा चारा, भूसा, चोकर व औषध सेवा।', value: 501, unit: 'प्रति गोमाता' },
  { title: 'वेद पाठशाला बटुक विद्यादान', desc: 'बटुकों के आवास, सात्विक भोजन, वस्त्र व ग्रंथ व्यवस्था।', value: 1100, unit: 'प्रति मास' },
  { title: 'अखंड यज्ञ हविष्य व गोघृत सेवा', desc: 'नित्य हवन हेतु देशी गाय का घृत, समिधा व जड़ी-बूटियाँ।', value: 2100, unit: 'प्रति आहुति' },
  { title: 'अन्नपूर्णा महाप्रसाद भंडारा', desc: 'साधु, संत एवं आगंतुक भक्तों हेतु एक समय का संपूर्ण भंडारा।', value: 5100, unit: 'प्रति दिवस' },
];

export function DonationSection() {
  const [copied, setCopied] = useState(false);
  const [selectedAmount, setSelectedAmount] = useState('1100');
  const [customAmount, setCustomAmount] = useState('');
  const upiId = 'info@navasanganakah.com';

  const finalAmount = customAmount ? customAmount : selectedAmount;
  const safeAmount = Number(finalAmount) > 0 ? finalAmount : '1100';
  const upiPayLink = `upi://pay?pa=${upiId}&pn=Yagya%20Ashram%20Navasanganakah&am=${safeAmount}&cu=INR&tn=Ashram%20Seva%20Sankalp`;

  const activeSeva = SEWAS.find((s) => String(s.value) === selectedAmount) || SEWAS[1];

  const handleUpiClick = () => {
    submitSevaDonation({
      donorName: 'सादर यजमान',
      amount: Number(safeAmount),
      sevaType: activeSeva.title,
      paymentMethod: 'UPI',
    }).catch(() => {});
  };

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="donation" className="py-20 bg-[#070b14] border-t border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>पारदर्शी आश्रम सहयोग</span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-wide">
            पुण्य-संवर्धन एवं पावन आश्रम सेवा
          </h2>
          <p className="text-xs sm:text-sm text-slate-300">
            शास्त्रानुसार यज्ञ, गोसेवा और वेद-विद्या के संवर्धन में समर्पित प्रत्येक पाई
            अक्षय पुण्य एवं कुल के अभ्युदय का कारण बनती है।
          </p>
        </div>

        {/* Seva Categories Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-12">
          {SEWAS.map((s, idx) => (
            <div
              key={idx}
              onClick={() => { setSelectedAmount(String(s.value)); setCustomAmount(''); }}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition cursor-pointer group ${
                String(s.value) === selectedAmount && !customAmount
                  ? 'bg-amber-950/20 border-amber-500/60 shadow-lg shadow-amber-500/10'
                  : 'bg-[#090e1c] border-slate-800 hover:border-amber-500/40'
              }`}
            >
              <div>
                <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  पावन संकल्प
                </span>
                <h4 className="font-serif text-base font-bold text-slate-100 mt-2.5 mb-1 group-hover:text-amber-300 transition">{s.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed font-sans">{s.desc}</p>
              </div>
              <div className="pt-3 mt-3 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 font-mono">₹ {s.value}</span>
                <span className="text-[10px] text-slate-400">{s.unit}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Payment & UPI Section */}
        <div className="max-w-3xl mx-auto rounded-3xl bg-[#090d18] border border-amber-500/30 p-6 sm:p-8 shadow-2xl mb-8">
          <div className="text-center sm:text-left mb-6">
            <h3 className="font-serif text-xl font-bold text-white mb-1">
              सहयोग राशि का चयन करें
            </h3>
            <p className="text-xs text-slate-400">
              अपनी श्रद्धा एवं सामर्थ्य के अनुसार आश्रम प्रकल्पों में ऑनलाइन आहुति समर्पित करें।
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 mb-6">
            {['501', '1100', '2100', '5100', '11000'].map((amt) => (
              <button
                key={amt}
                onClick={() => { setSelectedAmount(amt); setCustomAmount(''); }}
                className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition cursor-pointer ${
                  selectedAmount === amt && !customAmount
                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                    : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                ₹ {amt}
              </button>
            ))}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={999999}
              placeholder="अन्य राशि (₹)"
              aria-label="अन्य सहयोग राशि"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-32 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-amber-500 font-mono"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 justify-between pt-6 border-t border-slate-800">
            <div className="space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>१००% संप्रभु व पंजीकृत वैधानिक संस्थान</span>
              </div>
              <h4 className="font-serif text-lg font-bold text-white">
                नवसङ्गणकः मल्टीवेंचर्स (ओपीसी) प्राइवेट लिमिटेड
              </h4>
              <p className="text-xs text-slate-400 font-mono">
                CIN: U62011MP2026OPC087708 • PAN: AAMCN2157L • TAN: BPLN09084F
              </p>
              <p className="text-[11px] text-slate-400">
                निदेशक: आचार्य पंडित धीरेंद्र त्रिपाठी जी • वार्ड नं. २, सुठालिया, राजगढ़ (म.प्र.)
              </p>
            </div>

            <div className="flex flex-col items-center p-4 rounded-2xl bg-black/50 border border-slate-800 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-2">
                <QrCode className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-mono text-slate-400 mb-1">आधिकारिक UPI ID:</span>
              <button
                onClick={copyUpi}
                className="px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-500/40 text-amber-300 text-xs font-mono font-bold flex items-center gap-1.5 hover:bg-slate-800 transition cursor-pointer mb-2"
              >
                <span>{upiId}</span>
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              </button>
              <a
                href={upiPayLink}
                onClick={handleUpiClick}
                className="w-full py-1.5 px-3 rounded-lg bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-black text-[11px] font-bold text-center flex items-center justify-center gap-1 transition"
              >
                <span>UPI ऐप से दें (₹{safeAmount})</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
