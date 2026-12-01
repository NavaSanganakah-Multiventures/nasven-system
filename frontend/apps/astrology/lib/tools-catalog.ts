import type { LucideIcon } from 'lucide-react';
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
} from 'lucide-react';

export type ToolCategory = 'kundli' | 'dasha' | 'muhurat' | 'astro';

export interface ToolItem {
  href: string;
  icon: LucideIcon;
  title: string;
  desc: string;
  category: ToolCategory;
}

export const TOOL_CATEGORY_TABS: ReadonlyArray<{ id: 'all' | ToolCategory; label: string }> = [
  { id: 'all', label: 'सभी उपकरण (21)' },
  { id: 'kundli', label: '🌟 कुण्डली व वर्ग' },
  { id: 'dasha', label: '🔮 दशा व योग' },
  { id: 'muhurat', label: '☀️ पंचांग व मुहूर्त' },
  { id: 'astro', label: '🪐 खगोल, अंक व मिलान' },
];

export const ASTROLOGY_TOOLS_CATALOG: readonly ToolItem[] = [
  { href: '/tools/report', icon: FileText, title: 'सम्पूर्ण जन्मपत्रिका PDF', desc: 'दृक्-गणित लग्न, महादशा, शुभ योग एवं सम्पूर्ण जन्मपत्रिका विश्लेषण PDF', category: 'kundli' },
  { href: '/tools/astro', icon: Orbit, title: 'कुंडली व ग्रह स्पष्ट', desc: 'ग्रह स्थिति, षड्बल, भाव चलित + SVG चक्र (D1-D60)', category: 'kundli' },
  { href: '/tools/varga', icon: Layers, title: 'षोडशवर्ग चार्ट (D1-D60)', desc: 'नवमांश (D9), दशमांश (D10), होरा व 16 विभागीय कुंडलियां', category: 'kundli' },
  { href: '/tools/ashtakavarga', icon: Grid3x3, title: 'अष्टकवर्ग (SAV / BAV)', desc: '12 भाव बिंदु तालिका एवं सप्त-ग्रह भिन्नाष्टकवर्ग विश्लेषण', category: 'kundli' },
  { href: '/tools/yogas', icon: Sparkles, title: 'वैदिक योग व दोष', desc: 'पंचमहापुरुष, राजयोग, धनयोग, मांगलिक व कालसर्प योग विश्लेषण', category: 'dasha' },
  { href: '/tools/sadesati', icon: Shield, title: 'शनि साढ़े साती व ढैया', desc: 'साढ़े साती के 3 चरण, कंटक/अष्टम शनि व जीवन चक्र', category: 'dasha' },
  { href: '/tools/dasha', icon: Moon, title: 'दशा गणना', desc: 'विम्शोत्तरी, अष्टोत्तरी, योगिनी — 5 स्तर सूक्ष्म वृक्ष', category: 'dasha' },
  { href: '/tools/kp-jaimini', icon: Compass, title: 'के.पी. व जैमिनी ज्योतिष', desc: 'सब-लॉर्ड, 4-स्तरीय कारक, आत्मकारक (AK) व आरूढ़ पद', category: 'dasha' },
  { href: '/tools/varshphal', icon: Calendar, title: 'ताजिक वर्षफल', desc: 'वार्षिक सौर वापसी, मुन्था, वर्षेश, ताजिक योग व सहम', category: 'dasha' },
  { href: '/tools/lalkitab', icon: BookOpen, title: 'लाल किताब चक्र', desc: 'कालपुरुष सिद्धांत से नवग्रहों के लाल किताब भाव व फलित अध्ययन', category: 'dasha' },
  { href: '/tools/bnn', icon: GitBranch, title: 'भृगु नंदी नाड़ी (BNN)', desc: 'जन्म-तिथि आधारित नाड़ी योग, गुरु आयु प्रगति व करियर-विवाह', category: 'dasha' },
  { href: '/tools/panchang', icon: CalendarDays, title: 'दैनिक पंचांग', desc: 'तिथि, नक्षत्र, योग, करण, वार, सूर्योदय व सूर्यास्त', category: 'muhurat' },
  { href: '/tools/choghadiya', icon: Sun, title: 'चौघड़िया व 24 होरा', desc: 'दिन/रात चौघड़िया, 24 होरा, राहुकाल व सर्वकार्य सिद्धि मुहूर्त', category: 'muhurat' },
  { href: '/tools/muhurat', icon: Flower2, title: 'विवाह मुहूर्त', desc: 'दिन-वार शुभ/अशुभ, खरमास, भद्रा, लग्न शुद्धि व मुहूर्त खिड़की', category: 'muhurat' },
  { href: '/tools/prashna', icon: HelpCircle, title: 'प्रश्न कुण्डली', desc: 'तात्कालिक प्रश्न व काल-विधान-शास्त्र आधारित संभावना विश्लेषण', category: 'muhurat' },
  { href: '/tools/matchmaking', icon: HeartHandshake, title: 'कुंडली मिलान', desc: 'अष्टकूट 36 गुण मिलान + ग्रह मैत्री व गहन सिनेस्ट्री', category: 'astro' },
  { href: '/tools/ephemeris', icon: Globe, title: 'खगोलीय एफेमेरिस', desc: 'दैनिक ग्रह स्पष्ट अंश, वक्री/मार्गी गति व पृथ्वी से दूरी (AU)', category: 'astro' },
  { href: '/tools/numerology', icon: Hash, title: 'अंक ज्योतिष', desc: 'मूलांक, भाग्यांक, नामांक व संख्यात्मक स्वभाव अध्ययन', category: 'astro' },
  { href: '/tools/weather', icon: CloudRain, title: 'वैदिक मौसम', desc: 'मेघ गर्भ वर्षा संभावना + सप्त नाड़ी चक्र विश्लेषण', category: 'astro' },
  { href: '/tools/transit', icon: TrendingUp, title: 'गोचर व संक्रांति', desc: 'ग्रह राशि/नक्षत्र प्रवेश, गोचर फल व सौर संक्रांति काल', category: 'astro' },
  { href: '/tools/reverse', icon: Search, title: 'विपरीत गणना', desc: 'नष्ट जातक — ग्रह स्थिति से जन्म काल खोज प्रणाली', category: 'astro' },
];
