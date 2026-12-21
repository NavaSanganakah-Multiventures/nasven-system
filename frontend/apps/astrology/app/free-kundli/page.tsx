import Link from 'next/link';
import SeoLandingHero from '@/components/SeoLandingHero';
import PageFaqSection from '@/components/PageFaqSection';
import QuickKundliHero from '@/components/QuickKundliHero';

const STEPS = [
  {
    title: 'जन्म विवरण भरें',
    body: 'जन्म तिथि, समय और जन्म स्थान दर्ज करें। समय जितना सटीक होगा, लग्न व ग्रह स्थिति उतनी ही शुद्ध निकलेगी।',
  },
  {
    title: 'स्वचालित वैदिक गणना',
    body: 'हमारा इंजन लाहिरी अयनांश से कुंडली बनाता है — राशि, भाव, नक्षत्र, योग और षोडशवर्ग तत्काल गणना होते हैं।',
  },
  {
    title: 'पढ़ें, सहेजें, सलाह लें',
    body: 'कुंडली ऑनलाइन पढ़ें, अपने खाते में सहेजें — और गहराई चाहिए तो सत्यापित ज्योतिषी से परामर्श बुक करें।',
  },
];

const FAQS = [
  {
    q: 'क्या यह कुंडली वास्तव में निःशुल्क है?',
    a: 'हाँ। NASVEN Jyotish की जन्मपत्रिका, षोडशवर्ग, अष्टकवर्ग और दशा गणना पूर्णतः निःशुल्क है — न छिपा शुल्क, न रजिस्ट्रेशन अनिवार्य। केवल ज्योतिषी से व्यक्तिगत परामर्श के लिए उनकी सेवा शुल्क लगता है।',
  },
  {
    q: 'कुंडली बनाने के लिए जन्म समय कितना ज़रूरी है?',
    a: 'लग्न (Ascendant) लगभग हर 2 घंटे में बदलता है, इसलिए सटीक जन्म समय से भाव-गणना शुद्ध रहती है। समय अज्ञात हो तो प्रश्नकुंडली (Prashna) विधि से भी विश्लेषण संभव है।',
  },
  {
    q: 'कौन-सी अयनांश प्रणाली प्रयोग होती है?',
    a: 'वैदिक परंपरा के अनुरूप लाहिरी (Chitrapaksha) अयनांश — निरयण (Sidereal) राशि-चक्र पर आधारित गणना, जो भारतीय पंचांग से मेल खाती है।',
  },
  {
    q: 'क्या मोबाइल पर भी कुंडली बन सकती है?',
    a: 'बिल्कुल। यह पूरा टूल मोबाइल-अनुकूल है — जन्म विवरण भरते ही कुंडली चार्ट, वर्ग कुंडलियाँ और दशा फल स्क्रीन पर दिख जाते हैं।',
  },
];

export default function FreeKundliPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <SeoLandingHero
        title="फ्री ऑनलाइन"
        highlight="कुंडली — जन्मपत्रिका"
        description="जन्म तिथि, समय और स्थान से कुछ ही क्षणों में पूर्ण वैदिक जन्मपत्रिका बनाएँ — लग्न चार्ट, ग्रह स्पष्ट, नवमांश, अष्टकवर्ग बिंदु, महापुरुष व अन्य योग, और चल रही विम्शोत्तरी दशा सब कुछ हिंदी में।"
        primaryCta="अभी कुंडली बनाएँ"
        primaryHref="/tools/astro"
        points={[
          'लाहिरी अयनांश से शुद्ध गणना',
          'षोडशवर्ग (D1–D60) चार्ट',
          'अष्टकवर्ग 337 बिंदु विश्लेषण',
          'दशा-अंतर्दशा काल तालिका',
        ]}
      />

      <section aria-labelledby="instant-kundli" className="mx-auto max-w-xl">
        <h2 id="instant-kundli" className="mb-4 text-center text-xl font-bold text-foreground">
          अभी अपनी कुंडली बनाएँ
        </h2>
        <QuickKundliHero />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">आपकी कुंडली में क्या-क्या मिलेगा?</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['लग्न व राशि चार्ट', 'उत्थान लग्न सहित भाव-विभाजन, ग्रहों की राशि-नक्षत्र स्थिति।'],
            ['वर्ग कुंडलियाँ', 'नवमांश (D9) से षष्ठ्यंश तक — विवाह, करियर व आयु-विश्लेषण हेतु।'],
            ['योग व दोष', 'गजकेसरी, बुधादित्य जैसे शुभ योग; कालसर्प व मंगल दोष की जाँच।'],
            ['अष्टकवर्ग', '337 सर्वाष्टकवर्ग बिंदुओं से ग्रहों की वास्तविक बल-स्थिति।'],
            ['विम्शोत्तरी दशा', 'जन्म से क्रमशः महादशा-अंतर्दशा काल-तालिका और वर्तमान दशा।'],
            ['सहेजें व साझा करें', 'अपने खाते में कुंडली सहेजें और आवश्यकता पर पुनः देखें।'],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-line bg-surface p-4">
              <h3 className="text-sm font-bold text-accent">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">तीन चरणों में जन्मपत्रिका</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="rounded-xl border border-line bg-background/50 p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-500/15 text-sm font-bold text-accent">
                {index + 1}
              </span>
              <h3 className="mt-3 text-sm font-bold text-foreground">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-6 text-center">
        <h2 className="text-lg font-bold text-foreground">कुंडली पढ़ना सीखें या विशेषज्ञ से पूछें</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-muted">
          अपनी कुंडली की गहरी व्याख्या चाहिए? हमारे सत्यापित ज्योतिषी विवाह, करियर, स्वास्थ्य या मुहूर्त —
          किसी भी विषय पर व्यक्तिगत सत्र देते हैं।
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link
            href="/astrologers"
            className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-bold text-accent-contrast hover:bg-emerald-400"
          >
            ज्योतिषी चुनें
          </Link>
          <Link
            href="/tools/matchmaking"
            className="rounded-xl border border-line-strong px-5 py-2 text-sm font-semibold text-foreground hover:border-amber-500"
          >
            कुंडली मिलान करें
          </Link>
        </div>
      </section>

      <PageFaqSection heading="प्रायः पूछे जाने वाले प्रश्न" faqs={FAQS} />
    </main>
  );
}
