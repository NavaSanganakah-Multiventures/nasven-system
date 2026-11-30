'use client';

/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Frontend — All Tools Catalog with Responsive Filtering
 * Rule 06 / Rule 12 compliant: Sub-250 lines.
 */

import { useState } from 'react';
import Link from 'next/link';
import {
  Orbit,
  Moon,
  CalendarDays,
  HeartHandshake,
  Flower2,
  CloudRain,
  Search,
  Hash,
  TrendingUp,
  Sparkles,
  Shield,
  Sun,
  Compass,
  Calendar,
  HelpCircle,
  FileText,
  Grid3x3,
  Layers,
  BookOpen,
  GitBranch,
  Globe,
  ArrowRight,
} from 'lucide-react';
import ToolShell from '@/components/ToolShell';

interface ToolItem {
  href: string;
  icon: any;
  title: string;
  desc: string;
  category: 'kundli' | 'dasha' | 'muhurat' | 'astro';
}

const TOOLS: ToolItem[] = [
  { href: '/tools/report', icon: FileText, title: 'सम्पूर्ण जन्मपत्रिका PDF', desc: 'नासा परिशुद्ध लग्न, महादशा, शुभ योग, दोष परिहार व रत्न परामर्श PDF', category: 'kundli' },
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह स्पष्ट', desc: 'ग्रह स्थिति, षड्बल, भाव चलित + SVG चक्र (D1-D60)', category: 'kundli' },
  { href: '/tools/varga', icon: Layers, title: 'षोडशवर्ग चार्ट (D1-D60)', desc: 'नवमांश (D9), दशमांश (D10), होरा व 16 विभागीय कुंडलियां', category: 'kundli' },
  { href: '/tools/ashtakavarga', icon: Grid3x3, title: 'अष्टकवर्ग (SAV / BAV)', desc: '12 भाव बिंदु तालिका एवं सप्त-ग्रह भिन्नाष्टकवर्ग विश्लेषण', category: 'kundli' },
  { href: '/tools/yogas', icon: Sparkles, title: 'वैदिक योग व दोष', desc: 'पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प दोष परिहार', category: 'dasha' },
  { href: '/tools/sadesati', icon: Shield, title: 'शनि साढ़े साती व ढैया', desc: 'साढ़े साती के 3 चरण, कंटक/अष्टम शनि व जीवन चक्र', category: 'dasha' },
  { href: '/tools/dasha', icon: Moon, title: 'दशा गणना', desc: 'विम्शोत्तरी, अष्टोत्तरी, योगिनी — 5 स्तर सूक्ष्म वृक्ष', category: 'dasha' },
  { href: '/tools/kp-jaimini', icon: Compass, title: 'के.पी. व जैमिनी ज्योतिष', desc: 'सब-लॉर्ड, 4-स्तरीय कारक, आत्मकारक (AK) व आरूढ़ पद', category: 'dasha' },
  { href: '/tools/varshphal', icon: Calendar, title: 'ताजिक वर्षफल', desc: 'सौर वापसी, मुन्था, वर्षेश, ताजिक योग व सहम', category: 'dasha' },
  { href: '/tools/lalkitab', icon: BookOpen, title: 'लाल किताब चक्र', desc: 'कालपुरुष सिद्धांत से नवग्रहों के लाल किताब भाव व उपाय फल', category: 'dasha' },
  { href: '/tools/bnn', icon: GitBranch, title: 'भृगु नंदी नाड़ी (BNN)', desc: 'जन्म-तिथि आधारित नाड़ी योग, गुरु आयु प्रगति व करियर-विवाह', category: 'dasha' },
  { href: '/tools/panchang', icon: CalendarDays, title: 'दैनिक पंचांग', desc: 'तिथि, नक्षत्र, योग, करण, वार, सूर्योदय व सूर्यास्त', category: 'muhurat' },
  { href: '/tools/choghadiya', icon: Sun, title: 'चौघड़िया व 24 होरा', desc: 'दिन/रात चौघड़िया, 24 होरा, राहुकाल व शुभ मुहूर्त', category: 'muhurat' },
  { href: '/tools/muhurat', icon: Flower2, title: 'विवाह मुहूर्त', desc: 'दिन-वार शुभ/अशुभ, खरमास, भद्रा, लग्न शुद्धि व मुहूर्त काल', category: 'muhurat' },
  { href: '/tools/prashna', icon: HelpCircle, title: 'प्रश्न कुण्डली', desc: 'तात्कालिक प्रश्न कार्य सिद्धि विचार (नौकरी, विवाह, धन)', category: 'muhurat' },
  { href: '/tools/matchmaking', icon: HeartHandshake, title: 'कुंडली मिलान', desc: 'अष्टकूट 36 गुण मिलान + ग्रह मैत्री व गहन सिनेस्ट्री', category: 'astro' },
  { href: '/tools/ephemeris', icon: Globe, title: 'खगोलीय एफेमेरिस', desc: 'दैनिक ग्रह स्पष्ट अंश, वक्री/मार्गी गति, पृथ्वी से दूरी (AU)', category: 'astro' },
  { href: '/tools/numerology', icon: Hash, title: 'अंक ज्योतिष', desc: 'मूलांक, भाग्यांक, नामांक व अनुकूल रंग/धातु परामर्श', category: 'astro' },
  { href: '/tools/weather', icon: CloudRain, title: 'वैदिक मौसम', desc: 'वर्षा संभावना + सप्त नाड़ी चक्र विश्लेषण', category: 'astro' },
  { href: '/tools/transit', icon: TrendingUp, title: 'गोचर व संक्रांति', desc: 'ग्रह राशि/नक्षत्र प्रवेश, गोचर फल व सौर संक्रांति काल', category: 'astro' },
  { href: '/tools/reverse', icon: Search, title: 'विपरीत गणना', desc: 'नष्ट जातक — ग्रह स्थिति से जन्म काल खोज प्रणाली', category: 'astro' },
];

export default function ToolsPage() {
  const [activeCategory, setActiveCategory] = useState<'all' | 'kundli' | 'dasha' | 'muhurat' | 'astro'>('all');

  const filteredTools =
    activeCategory === 'all'
      ? TOOLS
      : TOOLS.filter((t) => t.category === activeCategory);

  return (
    <ToolShell
      title="सम्पूर्ण वैदिक गणना उपकरण"
      subtitle="21 से अधिक शास्त्रीय उपकरण — प्रत्येक उपकरण इन-हाउस नासा खगोलीय गणित इंजन से संचालित है।"
    >
      {/* Category Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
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

      {/* Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <span className="text-[10px] font-medium text-amber-400/80 group-hover:text-amber-300 flex items-center gap-0.5">
                  उपयोग करें <ArrowRight className="h-3 w-3" />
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
    </ToolShell>
  );
}
