'use client';

// Astrology NASA — Tools index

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
} from 'lucide-react';
import ToolShell from '@/components/ToolShell';

const TOOLS = [
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह', desc: 'ग्रह स्थिति + SVG कुंडली चक्र (उत्तर/दक्षिण शैली, D1-D60)' },
  { href: '/tools/yogas', icon: Sparkles, title: 'वैदिक योग व दोष', desc: 'पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प दोष परिहार' },
  { href: '/tools/sadesati', icon: Shield, title: 'शनि साढ़े साती व ढैया', desc: 'साढ़े साती के 3 चरण, कंटक/अष्टम शनि व जीवन चक्र' },
  { href: '/tools/choghadiya', icon: Sun, title: 'चौघड़िया व होरा', desc: 'दिन/रात चौघड़िया, 24 होरा, राहुकाल व शुभ मुहूर्त' },
  { href: '/tools/kp-jaimini', icon: Compass, title: 'के.पी. व जैमिनी ज्योतिष', desc: 'सब-लॉर्ड, 4-स्तरीय कारक, आत्मकारक (AK) व आरूढ़ पद' },
  { href: '/tools/dasha', icon: Moon, title: 'दशा गणना', desc: 'विम्शोत्तरी, अष्टोत्तरी, योगिनी' },
  { href: '/tools/panchang', icon: CalendarDays, title: 'पंचांग', desc: 'तिथि, नक्षत्र, योग, करण, वार' },
  { href: '/tools/matchmaking', icon: HeartHandshake, title: 'कुंडली मिलान', desc: 'अष्टकूट + सिनेस्ट्री' },
  { href: '/tools/muhurat', icon: Flower2, title: 'विवाह मुहूर्त', desc: 'शुभ दिन व लग्न' },
  { href: '/tools/weather', icon: CloudRain, title: 'वैदिक मौसम', desc: 'वर्षा संभावना + सप्त नाड़ी' },
  { href: '/tools/transit', icon: TrendingUp, title: 'गोचर व संक्रांति', desc: 'गोचर, ग्रह प्रवेश, संक्रांति' },
  { href: '/tools/reverse', icon: Search, title: 'विपरीत गणना', desc: 'नष्ट जातक' },
  { href: '/tools/numerology', icon: Hash, title: 'अंक ज्योतिष', desc: 'मूलांक, भाग्यांक, नामांक' },
];

export default function ToolsPage() {
  return (
    <ToolShell title="गणना उपकरण" subtitle="हर उपकरण आपकी API कुंजी या लॉगिन से जुड़ा है — मासिक कोटा अपने आप लागू होता है।">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group rounded-xl border border-slate-800 bg-slate-900/40 p-5 transition hover:border-amber-500/40 hover:bg-slate-900/70"
          >
            <t.icon className="mb-3 h-6 w-6 text-amber-400" />
            <h3 className="mb-1 font-semibold text-white group-hover:text-amber-300">{t.title}</h3>
            <p className="text-xs leading-relaxed text-slate-400">{t.desc}</p>
          </Link>
        ))}
      </div>
    </ToolShell>
  );
}
