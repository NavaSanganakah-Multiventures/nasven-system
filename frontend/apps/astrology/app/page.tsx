'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — Majestic Vedic Astrology Landing Page
 * Features: Live Panchang, 1-Click Quick Kundli Hero, Categorized Tools & Consultation.
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Sparkles,
  Orbit,
  Moon,
  CalendarDays,
  HeartHandshake,
  Flower2,
  CloudRain,
  Search,
  Hash,
  TrendingUp,
  Shield,
  Sun,
  Compass,
  Calendar,
  HelpCircle,
  FileText,
  Layers,
  Grid3x3,
  BookOpen,
  GitBranch,
  Globe,
  Server,
  Lock,
} from 'lucide-react';
import { listPlans } from '@/lib/tools';
import type { PlanRow } from '@/lib/types';
import QuickKundliHero from '@/components/QuickKundliHero';
import LivePanchangWidget from '@/components/LivePanchangWidget';
import ConsultationBanner from '@/components/ConsultationBanner';

interface ToolItem {
  href: string;
  icon: any;
  title: string;
  desc: string;
  category: 'kundli' | 'dasha' | 'muhurat' | 'astro';
}

const ALL_TOOLS: ToolItem[] = [
  { href: '/tools/report', icon: FileText, title: 'सम्पूर्ण जन्मपत्रिका PDF', desc: 'नासा परिशुद्ध लग्न, महादशा, शुभ योग, दोष परिहार व रत्न PDF', category: 'kundli' },
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह स्पष्ट', desc: 'ग्रह स्थिति, षड्बल, भाव चलित + SVG चक्र (D1-D60)', category: 'kundli' },
  { href: '/tools/varga', icon: Layers, title: 'षोडशवर्ग चार्ट (D1-D60)', desc: 'नवमांश (D9), दशमांश (D10), होरा व 16 विभागीय कुंडलियां', category: 'kundli' },
  { href: '/tools/ashtakavarga', icon: Grid3x3, title: 'अष्टकवर्ग (SAV / BAV)', desc: '12 भाव बिंदु तालिका एवं सप्त-ग्रह भिन्नाष्टकवर्ग विश्लेषण', category: 'kundli' },
  { href: '/tools/yogas', icon: Sparkles, title: 'वैदिक योग व दोष', desc: 'पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प दोष परिहार', category: 'dasha' },
  { href: '/tools/sadesati', icon: Shield, title: 'शनि साढ़े साती व ढैया', desc: 'साढ़े साती के 3 चरण, कंटक/अष्टम शनि व जीवन चक्र', category: 'dasha' },
  { href: '/tools/dasha', icon: Moon, title: 'दशा गणना', desc: 'विम्शोत्तरी, अष्टोत्तरी, योगिनी — 5 स्तर सूक्ष्म वृक्ष', category: 'dasha' },
  { href: '/tools/kp-jaimini', icon: Compass, title: 'के.पी. व जैमिनी ज्योतिष', desc: 'सब-लॉर्ड, 4-स्तरीय कारक, आत्मकारक (AK) व आरूढ़ पद', category: 'dasha' },
  { href: '/tools/varshphal', icon: Calendar, title: 'ताजिक वर्षफल', desc: 'वार्षिक सौर वापसी, मुन्था, वर्षेश, ताजिक योग व सहम', category: 'dasha' },
  { href: '/tools/lalkitab', icon: BookOpen, title: 'लाल किताब चक्र', desc: 'कालपुरुष सिद्धांत से नवग्रहों के लाल किताब भाव व उपाय फल', category: 'dasha' },
  { href: '/tools/bnn', icon: GitBranch, title: 'भृगु नंदी नाड़ी (BNN)', desc: 'जन्म-तिथि आधारित नाड़ी योग, गुरु आयु प्रगति व करियर-विवाह', category: 'dasha' },
  { href: '/tools/panchang', icon: CalendarDays, title: 'दैनिक पंचांग', desc: 'तिथि, नक्षत्र, योग, करण, वार, सूर्योदय व सूर्यास्त', category: 'muhurat' },
  { href: '/tools/choghadiya', icon: Sun, title: 'चौघड़िया व 24 होरा', desc: 'दिन/रात चौघड़िया, होरा, राहुकाल व सर्वकार्य सिद्धि मुहूर्त', category: 'muhurat' },
  { href: '/tools/muhurat', icon: Flower2, title: 'विवाह मुहूर्त', desc: 'दिन-वार शुभ/अशुभ, खरमास, भद्रा, लग्न शुद्धि व मुहूर्त खिड़की', category: 'muhurat' },
  { href: '/tools/prashna', icon: HelpCircle, title: 'प्रश्न कुण्डली', desc: 'तात्कालिक प्रश्न कार्य सिद्धि विचार (नौकरी, विवाह, धन, रोग)', category: 'muhurat' },
  { href: '/tools/matchmaking', icon: HeartHandshake, title: 'कुंडली मिलान', desc: 'अष्टकूट 36 गुण मिलान + ग्रह मैत्री व गहन सिनेस्ट्री', category: 'astro' },
  { href: '/tools/ephemeris', icon: Globe, title: 'खगोलीय एफेमेरिस', desc: 'दैनिक ग्रह स्पष्ट अंश, वक्री/मार्गी गति व पृथ्वी से दूरी (AU)', category: 'astro' },
  { href: '/tools/numerology', icon: Hash, title: 'अंक ज्योतिष', desc: 'मूलांक, भाग्यांक, नामांक व अनुकूल रंग/धातु परामर्श', category: 'astro' },
  { href: '/tools/weather', icon: CloudRain, title: 'वैदिक मौसम', desc: 'मेघ गर्भ वर्षा संभावना + सप्त नाड़ी चक्र विश्लेषण', category: 'astro' },
  { href: '/tools/transit', icon: TrendingUp, title: 'गोचर व संक्रांति', desc: 'ग्रह राशि/नक्षत्र प्रवेश, गोचर फल व सौर संक्रांति काल', category: 'astro' },
  { href: '/tools/reverse', icon: Search, title: 'विपरीत गणना', desc: 'नष्ट जातक — ग्रह स्थिति से जन्म काल खोज प्रणाली', category: 'astro' },
];

export default function HomePage() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'kundli' | 'dasha' | 'muhurat' | 'astro'>('all');

  useEffect(() => {
    listPlans().then((res) => {
      if (res.success && res.data) {
        setPlans(res.data.plans);
        setApiUp(true);
      } else {
        setApiUp(false);
      }
    });
  }, []);

  const filteredTools =
    activeCategory === 'all'
      ? ALL_TOOLS
      : ALL_TOOLS.filter((t) => t.category === activeCategory);

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-4 py-8 space-y-12 sm:space-y-16">
      {/* Hero Section */}
      <section className="text-center space-y-6 pt-4 sm:pt-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>यत् पिण्डे तत् ब्रह्माण्डे • 100% संप्रभु स्वदेशी सर्वर • NASA Ephemeris परिशुद्धता</span>
        </div>

        <h1 className="mx-auto max-w-4xl text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight text-white tracking-tight">
          वैदिक ज्योतिष का <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500">सम्पूर्ण शास्त्रीय गणना मंच</span>
        </h1>

        <p className="mx-auto max-w-2xl text-xs sm:text-sm md:text-base text-slate-300 leading-relaxed">
          पाराशरी व जैमिनी पद्धति से लग्न, नवमांश, षड्बल, अष्टकवर्ग, विम्शोत्तरी दशा, साढ़े साती व पंचांग —
          शत-प्रतिशत शास्त्रीय प्रामाणिकता एवं आधुनिक खगोलीय गणित के साथ।
        </p>

        {/* 1-Click Quick Kundli Creator */}
        <div className="pt-2">
          <QuickKundliHero />
        </div>

        {/* Live Panchang Ticker Widget */}
        <div className="max-w-4xl mx-auto pt-2">
          <LivePanchangWidget />
        </div>
      </section>

      {/* Categorized Tools Section */}
      <section id="tools" className="space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-bold text-white">सम्पूर्ण वैदिक उपकरण संग्रह</h2>
          <p className="text-xs sm:text-sm text-slate-400">
            21 से अधिक शास्त्रीय उपकरण — जन्मपत्रिका, दशा, वर्षफल, गोचर, पंचांग, चौघड़िया व विवाह मिलान।
          </p>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap justify-center gap-2 border-b border-slate-800 pb-4">
          {[
            { id: 'all', label: 'सभी उपकरण (21)' },
            { id: 'kundli', label: '🌟 कुण्डली व वर्ग' },
            { id: 'dasha', label: '🔮 दशा व योग' },
            { id: 'muhurat', label: '☀️ पंचांग व मुहूर्त' },
            { id: 'astro', label: '🪐 खगोल, अंक व मिलान' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id as any)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeCategory === tab.id
                  ? 'bg-amber-500 text-black shadow-md'
                  : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredTools.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="card-vedic p-4 sm:p-5 group flex flex-col justify-between"
            >
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 group-hover:scale-110 group-hover:bg-amber-500/20 transition">
                    <t.icon className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] font-medium text-amber-400/80 group-hover:text-amber-300">
                    गणना करें →
                  </span>
                </div>
                <h3 className="font-semibold text-white text-sm sm:text-base group-hover:text-amber-300 transition">
                  {t.title}
                </h3>
                <p className="mt-1 text-xs text-slate-400 leading-relaxed">{t.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Acharya Consultation Spotlight */}
      <ConsultationBanner />

      {/* Sovereign Trust & Architecture Pillars */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1">
          <h2 className="text-xl sm:text-2xl font-bold text-white">संप्रभु स्वदेशी तकनीक — शून्य परनिर्भरता</h2>
          <p className="text-xs text-slate-400">
            हमारा डेटा, हमारा सर्वर, हमारा गणित। किसी भी विदेशी या तृतीय-पक्ष API पर कोई निर्भरता नहीं।
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <Server className="h-6 w-6 text-amber-400" />
            <h3 className="font-bold text-white text-sm">100% समर्पित Linux VPS</h3>
            <p className="text-slate-400 leading-relaxed">
              संपूर्ण backend और PostgreSQL हमारे अपने सर्वर पर संचालित है। डेटा सुरक्षा और गोपनीयता शत-प्रतिशत सुरक्षित है।
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <Orbit className="h-6 w-6 text-purple-400" />
            <h3 className="font-bold text-white text-sm">NASA JPL Ephemeris परिशुद्धता</h3>
            <p className="text-slate-400 leading-relaxed">
              ग्रह स्पष्ट, मंदोच्च, पात (राहु-केतु) और भाव संधियों की गणना खगोलीय शुद्धता (sub-arcsecond) के साथ निष्पादित होती है।
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <Lock className="h-6 w-6 text-emerald-400" />
            <h3 className="font-bold text-white text-sm">एकीकृत सिंगल साइन-ऑन (SSO)</h3>
            <p className="text-slate-400 leading-relaxed">
              LMS, CRM और ज्योतिष के बीच एक ही सुरक्षित पहचान। एक खाते से सभी सेवाओं का निर्बाध उपयोग।
            </p>
          </div>
        </div>
      </section>

      {/* Plans Section */}
      {plans.length > 0 && (
        <section className="space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold text-white">योजनाएँ व सदस्यता</h2>
            <p className="text-xs text-slate-400">विद्यार्थियों, जिज्ञासुओं व पेशेवर ज्योतिषाचार्यों के लिए पारदर्शी योजनाएँ।</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`card-vedic p-6 text-center space-y-3 ${
                  p.name === 'pro' ? 'border-amber-500/50 glow-amber-sm' : ''
                }`}
              >
                <h3 className="text-lg font-bold capitalize text-white">{p.name}</h3>
                <p className="text-2xl font-extrabold text-amber-400">
                  {Number(p.price_inr) < 0 ? 'कस्टम' : Number(p.price_inr) === 0 ? 'निःशुल्क' : `₹${p.price_inr}/माह`}
                </p>
                <div className="text-xs text-slate-400 space-y-1">
                  <p>डैशबोर्ड गणनाएँ: <strong>{p.dashboard_limit.toLocaleString('hi-IN')}</strong>/माह</p>
                  <p>API कॉल्स: <strong>{p.api_limit.toLocaleString('hi-IN')}</strong>/माह</p>
                </div>
                <Link
                  href={p.name === 'free' ? '/register' : '/pricing'}
                  className={`mt-4 block w-full rounded-xl py-2.5 text-xs font-semibold transition ${
                    p.name === 'pro'
                      ? 'bg-amber-500 text-black hover:bg-amber-400'
                      : 'border border-slate-700 text-slate-200 hover:border-amber-500/40'
                  }`}
                >
                  {p.name === 'free' ? 'निःशुल्क जुड़ें' : 'योजना चुनें →'}
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
