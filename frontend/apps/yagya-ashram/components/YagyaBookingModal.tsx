'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Sovereign Portal — Online Yagya Sankalp Booking Modal
 */

import React, { useState } from 'react';
import { X, Flame, CheckCircle2, User, Phone, MapPin, Sparkles } from 'lucide-react';
import { YAGYA_SERVICES } from './YagyaServices';

const NAKSHATRAS = [
  'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा',
  'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
  'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती',
];

interface YagyaBookingModalProps {
  initialYagyaId?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function YagyaBookingModal({ initialYagyaId, isOpen, onClose }: YagyaBookingModalProps) {
  const [yagyaId, setYagyaId] = useState(initialYagyaId || 'agnihotra');
  const [fullName, setFullName] = useState('');
  const [gotra, setGotra] = useState('');
  const [nakshatra, setNakshatra] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [address, setAddress] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [token, setToken] = useState('YA-108108');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setToken('YA-' + Math.floor(100000 + Math.random() * 900000));
    setSubmitted(true);
  };

  const handleReset = () => {
    setSubmitted(false);
    onClose();
  };

  const inputCls = 'w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-slate-100 placeholder:text-slate-600 outline-none focus:border-amber-500 transition';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="w-full max-w-xl rounded-3xl bg-[#090e1c] border border-amber-500/30 p-6 sm:p-8 shadow-2xl relative my-8">
        <button
          onClick={handleReset}
          className="absolute top-5 right-5 p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {!submitted ? (
          <div>
            <div className="flex items-center gap-2 text-amber-400 mb-2">
              <Flame className="w-5 h-5" />
              <span className="text-xs font-mono uppercase tracking-wider">वैदिक यज्ञ संकल्प प्रपत्र</span>
            </div>
            <h3 className="font-serif text-2xl font-bold text-white mb-1">
              ऑनलाइन पावन यज्ञ संकल्प
            </h3>
            <p className="text-xs text-slate-400 mb-6 font-sans">
              आश्रम में आपके नाम एवं गोत्रोच्चार द्वारा आहुति अर्पित की जाएगी तथा पावन भस्म व प्रसाद प्रेषित किया जाएगा।
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">यजमान का पूरा नाम *</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="उदा. आचार्य धीरेंद्र त्रिपाठी"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">गोत्र (Gotra) *</label>
                  <input
                    required
                    value={gotra}
                    onChange={(e) => setGotra(e.target.value)}
                    placeholder="उदा. भारद्वाज / कश्यप"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">जन्म नक्षत्र</label>
                  <select value={nakshatra} onChange={(e) => setNakshatra(e.target.value)} className={inputCls}>
                    <option value="">— नक्षत्र चुनें —</option>
                    {NAKSHATRAS.map((n, i) => (
                      <option key={i} value={n}>{i + 1}. {n}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">यज्ञ व अनुष्ठान प्रकार *</label>
                  <select required value={yagyaId} onChange={(e) => setYagyaId(e.target.value)} className={inputCls}>
                    {YAGYA_SERVICES.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">संपर्क नंबर (WhatsApp) *</label>
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-300 mb-1.5">अभिलषित संकल्प तिथि *</label>
                  <input
                    required
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1.5">प्रसाद प्रेषण हेतु पूर्ण पता</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="मकान नंबर, गली, ग्राम/नगर, पिनकोड (ताकि पावन रक्षासूत्र व भस्म भेजा जा सके)..."
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-orange-600 via-amber-500 to-amber-400 hover:from-orange-500 hover:to-amber-300 text-black font-bold text-xs uppercase tracking-wider shadow-xl shadow-orange-600/30 transition cursor-pointer mt-4"
              >
                पावन संकल्प प्रेषित करें →
              </button>
            </form>
          </div>
        ) : (
          <div className="text-center py-8 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-white">
              संकल्प सफलतापूर्वक पंजीकृत हुआ!
            </h3>
            <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
              धन्यवाद <strong className="text-amber-400">{fullName}</strong> जी। आपका गोत्र <strong className="text-amber-400">{gotra}</strong> आश्रम के वैदिक आचार्यों को प्राप्त हो चुका है।
              निर्धारित तिथि पर आहुति अर्पण के उपरांत आपको सूचना प्रेषित की जाएगी।
            </p>
            <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400">
              संकल्प क्रमांक: {token} • पावन आश्रम आशीर्वाद
            </div>
            <button
              onClick={handleReset}
              className="px-6 py-2.5 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition cursor-pointer"
            >
              पूर्ण करें
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
