'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarHeart, ShieldCheck, Clock, PhoneCall } from 'lucide-react';
import ConsultBookingForm from '@/components/ConsultBookingForm';
import ConsultTracker from '@/components/ConsultTracker';
import ResearchOutputNotice from '@/components/ResearchOutputNotice';

function ConsultContent() {
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get('topic') || undefined;
  const dob = searchParams.get('dob') || undefined;
  const tob = searchParams.get('tob') || undefined;
  const latRaw = Number(searchParams.get('lat'));
  const lonRaw = Number(searchParams.get('lon'));
  const tzRaw = Number(searchParams.get('tz'));
  const initialBirth = dob
    ? {
        dob,
        tob,
        lat: Number.isFinite(latRaw) ? latRaw : undefined,
        lon: Number.isFinite(lonRaw) ? lonRaw : undefined,
        tz: Number.isFinite(tzRaw) ? tzRaw : undefined,
      }
    : undefined;

  return (
    <>
      <ConsultBookingForm key={dob || 'default'} initialTopic={initialTopic} initialBirth={initialBirth} />
      <ConsultTracker />
    </>
  );
}

export default function ConsultPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          <CalendarHeart className="h-3.5 w-3.5" /> आचार्य परामर्श एवं जन्मपत्रिका विश्लेषण
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          व्यक्तिगत वैदिक ज्योतिष परामर्श अपॉइंटमेंट बुक करें
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          शास्त्रीय खगोलीय गणना, विंशोत्तरी दशा एवं पाराशरी योगों के आधार पर अपने प्रश्नों पर व्यक्तिगत मार्गदर्शन प्राप्त करें। बिना लॉगिन के भी सीधे अपॉइंटमेंट अनुरोध दर्ज कर सकते हैं।
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 text-xs text-slate-300 sm:grid-cols-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <Clock className="h-4 w-4 text-amber-400 shrink-0" />
            <span>प्रातः 10:00 से सायं 07:00 IST स्लॉट</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <PhoneCall className="h-4 w-4 text-amber-400 shrink-0" />
            <span>फ़ोन, वीडियो कॉल व प्रत्यक्ष भेंट विकल्प</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
            <span>टोकन द्वारा लाइव अपॉइंटमेंट ट्रैकिंग</span>
          </div>
        </div>
      </section>

      <Suspense fallback={<div className="text-sm text-slate-400">परामर्श फ़ॉर्म लोड हो रहा है…</div>}>
        <ConsultContent />
      </Suspense>

      <ResearchOutputNotice id="research-output-notice" className="mt-4" />
    </main>
  );
}
