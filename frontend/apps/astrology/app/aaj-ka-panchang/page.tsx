import Link from 'next/link';
import SeoLandingHero from '@/components/SeoLandingHero';
import PageFaqSection from '@/components/PageFaqSection';

const ANGAS = [
  ['तिथि', 'प्रतिपदा से पूर्णिमा/अमावस्या तक चंद्र-सूर्य भेद की 15 कलाएँ — व्रत, उत्सव व मुहूर्त का आधार।'],
  ['वार', 'सप्ताह का दिन — प्रत्येक वार का स्वामी ग्रह और उसका शुभ कार्य-नियम।'],
  ['नक्षत्र', '27 नक्षत्रों में चंद्र की स्थिति — नामकरण, यात्रा व शुभ कार्य निर्णय।'],
  ['योग', 'चंद्र-सूर्य का कोणीय योग — 27 योगों से दिन की शुभता।'],
  ['करण', 'तिथि का आधा भाग — 11 करणों में से उस दिन का करण।'],
];

const FAQS = [
  {
    q: 'राहुकाल में क्या नहीं करना चाहिए?',
    a: 'राहुकाल (प्रतिदिन लगभग 90 मिनट) में नया कार्य आरंभ करना, मुहूर्त निकालना, सौदा पक्का करना व यात्रा शुभ नहीं मानी जाती। पहले से चले आ रहे दैनिक कार्यों में कोई बाधा नहीं होती।',
  },
  {
    q: 'अभिजीत मुहूर्त क्यों विशेष है?',
    a: 'दोपहर लगभग 8 वृक्षा-विंडो (24 मिनट) का यह मुहूर्त स्वाभाविक रूप से शुभ माना जाता है — विवाह, गृह-प्रवेश, व्यापार आरंभ जैसे कार्यों के लिए बिना विस्तृत पंचांग-खोज के उपयोगी।',
  },
  {
    q: 'चौघड़िया क्या है?',
    a: 'दिन-रात्रि के 8-8 भागों में बँटा समय-चक्र, जिसमें अमृत, शुभ, लाभ, चल आदि चौघड़िये आते हैं। यात्रा व आरंभिक कार्यों के लिए परंपरागत रूप से लोकप्रिय — हमारा पंचांग दिन व रात्रि दोनों के चौघड़िये दिखाता है।',
  },
  {
    q: 'पंचांग की गणना किस आधार पर होती है?',
    a: 'निरयण (सायन-अयनांश निष्कर्ष) चंद्र-सूर्य गणना पर — लाहिरी अयनांश से तिथि, नक्षत्र, योग व करण निकलते हैं। यही पद्धति भारतीय तिथि-पर्व निर्धारण से मेल खाती है।',
  },
];

export default function AajKaPanchangPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <SeoLandingHero
        title="आज का"
        highlight="पंचांग — दैनिक शुभ समय"
        description="आज की तिथि, वार, नक्षत्र, योग, करण, राहुकाल, अभिजीत मुहूर्त, दिशाशूल और दिन-रात्रि चौघड़िया — हर दिन अद्यतन वैदिक पंचांग, ताकि प्रत्येक शुभ कार्य सही समय पर हो।"
        primaryCta="आज का पंचांग देखें"
        primaryHref="/tools/panchang"
        secondaryCta="चौघड़िया समय-तालिका"
        secondaryHref="/tools/choghadiya"
        points={[
          'पाँच अंग: तिथि, वार, नक्षत्र, योग, करण',
          'राहुकाल व दिशाशूल से सावधानी',
          'अभिजीत मुहूर्त स्वतः दैनिक अद्यतन',
          'दिन-रात्रि चौघड़िया तालिका',
        ]}
      />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">पंचांग के पाँच अंग</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ANGAS.map(([name, body]) => (
            <div key={name} className="rounded-xl border border-line bg-surface/40 p-4">
              <h3 className="text-sm font-bold text-amber-300">{name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-soft">{body}</p>
            </div>
          ))}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <h3 className="text-sm font-bold text-emerald-300">शुभ समय सूचना</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-text-soft">
              राहुकाल, अभिजीत मुहूर्त व दिशाशूल सहित — सभी समय स्थानीय अक्षांश-देशांतर पर सटीक।
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6 text-center">
        <h2 className="text-lg font-bold text-foreground">मुहूर्त निकलवाना है?</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-text-soft">
          विवाह, गृह-प्रवेश, व्यापार आरंभ जैसे निर्णायक कार्यों के लिए पंचांग देखकर सत्यापित ज्योतिषी से
          व्यक्तिगत मुहूर्त निकलवाएँ — आपकी कुंडली और दशा के अनुसार।
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link
            href="/astrologers?specialty=मुहूर्त"
            className="rounded-xl bg-accent px-5 py-2 text-sm font-bold text-accent-contrast hover:bg-accent-strong"
          >
            मुहूर्त-विशेषज्ञ ज्योतिषी
          </Link>
          <Link
            href="/tools/choghadiya"
            className="rounded-xl border border-line-strong px-5 py-2 text-sm font-semibold text-foreground hover:border-amber-500"
          >
            चौघड़िया टूल
          </Link>
        </div>
      </section>

      <PageFaqSection heading="पंचांग संबंधी प्रश्न" faqs={FAQS} />
    </main>
  );
}
