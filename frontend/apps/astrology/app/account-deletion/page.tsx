import type { Metadata } from 'next';
import { buildPageMetadata } from '@/lib/seo';
import { Mail, Trash2, ShieldCheck, Clock, FileText } from 'lucide-react';

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: 'खाता हटाने का अनुरोध (Account Deletion)',
    description: 'NASVEN Jyotish खाता और संबद्ध डेटा हटाने का अनुरोध कैसे करें — steps, क्या delete होता है और क्या रहता है।',
    path: '/account-deletion',
  }),
  robots: { index: true, follow: true },
};

const steps = [
  {
    title: '1. ईमेल भेजें',
    body: 'अपने registered ईमेल से info@navasanganakah.com पर ईमेल भेजें। Subject में लिखें: "Account Deletion Request — NASVEN Jyotish".',
  },
  {
    title: '2. पहचान की पुष्टि',
    body: 'ईमेल में अपना registered ईमेल या username बताएँ। सुरक्षा के लिए हम आपसे registered ईमेल पर confirmation भेजेंगे।',
  },
  {
    title: '3. प्रक्रिया पूरी',
    body: '7 दिन के भीतर पुष्टि और 30 दिन के भीतर आपका खाता व संबद्ध डेटा स्थायी रूप से हटा दिया जाएगा।',
  },
];

const deletedData = [
  'आपका नाम व ईमेल पता (खाता प्रोफ़ाइल)',
  'फ़ोन नंबर (परामर्श बुकिंग से)',
  'जन्म विवरण — तिथि, समय, स्थान',
  'सहेजी गई कुंडलियाँ व गणना इतिहास',
  'अपॉइंटमेंट इतिहास व समीक्षाएँ',
  'सक्रिय सदस्यता (subscription) रद्द हो जाएगी',
];

const retainedData = [
  'चालान/भुगतान रिकॉर्ड — कानूनी व कर (tax) आवश्यकताओं के लिए भारतीय क़ानून के अनुसार सीमित अवधि तक',
  'पूर्णतः गुमनाम (anonymised) उपयोग-आँकड़े — जिनसे आपकी पहचान नहीं हो सकती',
];

export default function AccountDeletionPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 space-y-10">
      <header className="rounded-2xl border border-red-500/25 bg-red-500/5 p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs text-red-300">
          <Trash2 className="h-3.5 w-3.5" /> NASVEN Jyotish — खाता हटाने का अनुरोध
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          अपना खाता व संबद्ध डेटा हटाएँ
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          NASVEN Jyotish (NASVEN Astrology ऐप सहित) का आपका खाता कभी भी हटाने का अनुरोध कर सकते हैं।
          नीचे दिए तीन आसान चरण follow करें — कोई शुल्क नहीं, कोई प्रश्न नहीं।
        </p>
        <a
          href="mailto:info@navasanganakah.com?subject=Account%20Deletion%20Request%20%E2%80%94%20NASVEN%20Jyotish"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-400"
        >
          <Mail className="h-4 w-4" /> अनुरोध ईमेल खोलें
        </a>
      </header>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">अनुरोध कैसे करें (3 चरण)</h2>
        <div className="space-y-3">
          {steps.map((step) => (
            <div key={step.title} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h3 className="text-sm font-bold text-amber-300">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5 text-red-400" /> क्या-क्या हटाया जाएगा
        </h2>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <ul className="space-y-1.5 text-sm text-slate-300">
            {deletedData.map((item) => (
              <li key={item}>❌ {item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <ShieldCheck className="h-5 w-5 text-emerald-400" /> क्या सुरक्षित रहेगा (क़ानूनी आवश्यकता)
        </h2>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <ul className="space-y-1.5 text-sm text-slate-300">
            {retainedData.map((item) => (
              <li key={item}>🔒 {item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 text-xs text-slate-400">
        <p className="flex items-center gap-1.5 font-semibold text-slate-300">
          <Clock className="h-4 w-4 text-amber-400" /> समय-सीमा
        </p>
        <p className="mt-2 leading-relaxed">
          पुष्टि: अनुरोध मिलने के 7 दिन के भीतर • पूर्ण हटाई (deletion): 30 दिन के भीतर • कोई भी प्रश्न हो तो वही
          ईमेल लिखें — हम भारतीय समय के अनुसार कार्य-दिवसों में उत्तर देते हैं।
        </p>
      </section>
    </main>
  );
}
