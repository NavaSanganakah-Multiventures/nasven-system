import Link from 'next/link';
import SeoLandingHero from '@/components/SeoLandingHero';
import PageFaqSection from '@/components/PageFaqSection';

const MAHADASHAS = [
  ['केतु', '7 वर्ष', 'आध्यात्मिक उन्नति, वैराग्य व अप्रत्याशित परिवर्तन।'],
  ['शुक्र', '20 वर्ष', 'सुख-साधन, कला, प्रेम व भौतिक समृद्धि।'],
  ['सूर्य', '6 वर्ष', 'प्रतिष्ठा, पिता-संबंध, सरकारी योग व आत्मविश्वास।'],
  ['चंद्र', '10 वर्ष', 'मातृ-सुख, मानसिक शांति व जन-संपर्क।'],
  ['मंगल', '7 वर्ष', 'साहस, परिश्रम, भूमि-संबंध व संघर्ष से सिद्धि।'],
  ['राहु', '18 वर्ष', 'महत्वाकांक्षा, विदेश यात्रा व अनुभव-प्रयोग।'],
  ['गुरु', '16 वर्ष', 'विवाह, संतान, धर्म-कर्म व गुरु-कृपा।'],
  ['शनि', '19 वर्ष', 'कर्म-परीक्षा, दीर्घ परिश्रम की सिद्धि व वैराग्य।'],
  ['बुध', '17 वर्ष', 'वाणी, व्यापार, गणित व मित्रता।'],
];

const FAQS = [
  {
    q: 'विम्शोत्तरी दशा क्या है?',
    a: '120 वर्ष के चक्र पर आधारित नक्षत्र-दशा पद्धति, जिसमें नौ ग्रह क्रमशः अपनी निश्चित अवधि की महादशा देते हैं। जन्म-नक्षत्र के स्वामी से दशा-क्रम आरंभ होता है — यही किसी घटना के समय का सबसे विश्वसनीय सूचक मानी जाती है।',
  },
  {
    q: 'महादशा और अंतर्दशा में क्या अंतर है?',
    a: 'महादशा प्रमुख ग्रह का लंबा काल है (जैसे शुक्र 20 वर्ष); उसी अंदर प्रत्येक ग्रह की उप-अवधि अंतर्दशा (भुक्ति) कहलाती है। फल दोनों के संयोग से निकलता है — महादशा मार्ग देती है, अंतर्दशा घटना।',
  },
  {
    q: 'दशा कैलकुलेशन के लिए जन्म समय कितना ज़रूरी है?',
    a: 'दशा का आरंभ-बिंदु चंद्र-नक्षत्र की शेष अंश पर निर्भर करता है। जन्म समय में 2-4 मिनट की भिन्नता भी अंतर्दशा की तिथि को साधारणतः कुछ मास तक खिसका सकती है, इसलिए सटीक समय दर्ज करें।',
  },
  {
    q: 'क्या दशा से घटना का समय ज्ञात हो सकता है?',
    a: 'हाँ — ज्योतिषी गोचर, दशा व वर्षफल (यदि जन्मपत्रिका हो) के संधि-बिंदु से घटना-समय का सूक्ष्म अनुमान लगाते हैं। इसीलिए निर्णायक निर्णयों में सत्यापित ज्योतिषी से दशा-विश्लेषण कराना लाभकारी है।',
  },
];

export default function DashaCalculatorPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <SeoLandingHero
        title="विम्शोत्तरी"
        highlight="दशा कैलकुलेटर"
        description="अपनी चल रही महादशा और अंतर्दशा तत्काल जानें — जन्म विवरण से निकलती संपूर्ण 120-वर्षीय दशा-तालिका, प्रत्येक महादशा की प्रारंभ-समाप्ति तिथियाँ और वर्तमान दशा का वैदिक फल-विवरण।"
        primaryCta="दशा गणना करें"
        primaryHref="/tools/dasha"
        points={[
          'वर्तमान महादशा-अंतर्दशा तत्काल',
          'सभी 9 महादशाओं की तिथि-तालिका',
          'नक्षत्र-आधारित शुद्ध आरंभ-बिंदु',
          'दशा-फल सहित हिंदी विवरण',
        ]}
      />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white sm:text-2xl">नौ महादशाएँ और उनकी अवधि</h2>
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-300">
              <tr>
                <th className="px-4 py-2.5 font-semibold">महादशा</th>
                <th className="px-4 py-2.5 font-semibold">अवधि</th>
                <th className="px-4 py-2.5 font-semibold">प्रमुख फल-क्षेत्र</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950/40 text-slate-300">
              {MAHADASHAS.map(([graha, duration, phal]) => (
                <tr key={graha}>
                  <td className="px-4 py-2.5 font-semibold text-amber-300">{graha}</td>
                  <td className="px-4 py-2.5">{duration}</td>
                  <td className="px-4 py-2.5">{phal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-500">
          क्रम चक्रीय है — आपकी जन्म-नक्षत्र के स्वामी से आरंभ होकर यही क्रम चलता है।
        </p>
      </section>

      <section className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6 text-center">
        <h2 className="text-lg font-bold text-white">दशा ज्ञात हुई — अब आगे क्या?</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-300">
          शुभ दशा का लाभ उठाने या कठिन दशा के उपाय जानने हेतु अपनी कुंडली के साथ सत्यापित ज्योतिषी से
          व्यक्तिगत विश्लेषण कराएँ।
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link
            href="/astrologers"
            className="rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-accent-contrast hover:bg-amber-400"
          >
            ज्योतिषी से पूछें
          </Link>
          <Link
            href="/free-kundli"
            className="rounded-xl border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-200 hover:border-amber-500"
          >
            फ्री कुंडली बनाएँ
          </Link>
        </div>
      </section>

      <PageFaqSection heading="दशा संबंधी प्रश्न" faqs={FAQS} />
    </main>
  );
}
