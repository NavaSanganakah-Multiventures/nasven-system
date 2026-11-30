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
  Calendar,
  HelpCircle,
  FileText,
  Grid3x3,
  Layers,
  BookOpen,
  GitBranch,
  Globe,
} from 'lucide-react';
import ToolShell from '@/components/ToolShell';

const TOOLS = [
  { href: '/tools/report', icon: FileText, title: 'सम्पूर्ण जन्मपत्रिका PDF', desc: 'नासा परिशुद्ध लग्न, महादशा, शुभ योग, दोष परिहार व रत्न परामर्श PDF' },
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह स्पष्ट', desc: 'ग्रह स्थिति, षड्बल, भाव चलित + SVG चक्र (D1-D60)' },
  { href: '/tools/varga', icon: Layers, title: 'षोडशवर्ग चार्ट (D1-D60)', desc: 'नवमांश (D9), दशमांश (D10), होरा व 16 विभागीय कुंडलियां' },
  { href: '/tools/ashtakavarga', icon: Grid3x3, title: 'अष्टकवर्ग (SAV / BAV)', desc: '12 भाव बिंदु तालिका एवं सप्त-ग्रह भिन्नाष्टकवर्ग विश्लेषण' },
  { href: '/tools/yogas', icon: Sparkles, title: 'वैदिक योग व दोष', desc: 'पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प दोष परिहार' },
  { href: '/tools/sadesati', icon: Shield, title: 'शनि साढ़े साती व ढैया', desc: 'साढ़े साती के 3 चरण, कंटक/अष्टम शनि व जीवन चक्र' },
  { href: '/tools/lalkitab', icon: BookOpen, title: 'लाल किताब चक्र', desc: 'कालपुरुष सिद्धांत से नवग्रहों के लाल किताब भाव व राशि फल' },
  { href: '/tools/bnn', icon: GitBranch, title: 'भृगु नंदी नाड़ी (BNN)', desc: 'जन्म-तिथि आधारित नाड़ी योग, गुरु आयु प्रगति व करियर-विवाह' },
  { href: '/tools/ephemeris', icon: Globe, title: 'खगोलीय एफेमेरिस व मंदोच्च', desc: 'दैनिक ग्रह अंश, वक्री/मार्गी गति, पृथ्वी से दूरी (AU) व अप्सिस' },
  { href: '/tools/choghadiya', icon: Sun, title: 'चौघड़िया व होरा', desc: 'दिन/रात चौघड़िया, 24 होरा, राहुकाल व शुभ मुहूर्त' },
  { href: '/tools/kp-jaimini', icon: Compass, title: 'के.पी. व जैमिनी ज्योतिष', desc: 'सब-लॉर्ड, 4-स्तरीय कारक, आत्मकारक (AK) व आरूढ़ पद' },
  { href: '/tools/varshphal', icon: Calendar, title: 'ताजिक वर्षफल', desc: 'सौर वापसी, मुन्था, वर्षेश, ताजिक योग व सहम' },
  { href: '/tools/prashna', icon: HelpCircle, title: 'प्रश्न कुण्डली', desc: 'तात्कालिक प्रश्न कार्य सिद्धि विचार (नौकरी, विवाह, धन)' },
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
        <p className="text-xs sm:text-sm text-slate-200">
          व्यक्तिगत जन्मपत्रिका विश्लेषण या किसी प्रश्न पर विशेष मार्गदर्शन चाहिए?
        </p>
        <Link
          href="/consult"
          className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400"
        >
          आचार्य परामर्श अपॉइंटमेंट बुक करें →
        </Link>
      </div>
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
