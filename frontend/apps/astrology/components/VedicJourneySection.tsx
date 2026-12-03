import Link from 'next/link';
import { Calendar, Compass, FileText } from 'lucide-react';

const STEPS = [
  {
    id: 'step-birth',
    step: '01',
    icon: Calendar,
    title: 'जन्म विवरण दर्ज करें',
    desc: 'जन्म तिथि, समय और स्थान (शहर खोज सहित) चुनकर सटीक अक्षांश-देशांतर के साथ कुंडली आरंभ करें।',
    href: '/tools/astro',
    cta: 'कुंडली बनाएं →',
  },
  {
    id: 'step-analysis',
    step: '02',
    icon: Compass,
    title: '21+ शास्त्रीय विश्लेषण देखें',
    desc: 'D1–D60 षोडशवर्ग, अष्टकवर्ग, षड्बल, विम्शोत्तरी दशा, साढ़े साती व लाल किताब एक ही मंच पर देखें।',
    href: '/tools',
    cta: 'सभी उपकरण खोलें →',
  },
  {
    id: 'step-consult',
    step: '03',
    icon: FileText,
    title: 'PDF रिपोर्ट व आचार्य परामर्श',
    desc: 'सम्पूर्ण जन्मपत्रिका PDF डाउनलोड करें या आचार्य पंडित से व्यक्तिगत ज्योतिष परामर्श स्लॉट बुक करें।',
    href: '/consult',
    cta: 'परामर्श बुक करें →',
  },
] as const;

export default function VedicJourneySection() {
  return (
    <section id="how-it-works" className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl sm:text-3xl font-bold text-white">कैसे उपयोग करें — 3 सरल चरण</h2>
        <p className="text-xs sm:text-sm text-slate-400">
          सटीक वैदिक खगोलीय गणना से लेकर व्यक्तिगत मार्गदर्शन तक सहज अनुभव।
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STEPS.map((item) => (
          <div key={item.id} className="card-vedic p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold tracking-widest text-amber-400/70">
                  चरण {item.step}
                </span>
              </div>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
            <Link
              href={item.href}
              className="inline-flex min-h-6 items-center text-xs font-semibold text-amber-400 transition hover:text-amber-300"
            >
              {item.cta}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
