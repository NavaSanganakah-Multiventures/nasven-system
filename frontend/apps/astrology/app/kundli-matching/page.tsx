import Link from 'next/link';
import SeoLandingHero from '@/components/SeoLandingHero';
import PageFaqSection from '@/components/PageFaqSection';

const KOOTAS = [
  ['वर्ण (1 अंक)', 'मानसिक अनुकूलता व आत्म-सम्मान का स्तर।'],
  ['वश्य (2 अंक)', 'परस्पर प्रभाव-क्षमता एक-दूसरे पर।'],
  ['तारा (3 अंक)', 'स्वास्थ्य व दैव-गति की शुभता।'],
  ['योनि (4 अंक)', 'शारीरिक व मानसिक आकर्षण की तीव्रता।'],
  ['गृह मैत्री (5 अंक)', 'पारिवारिक व्यवहार व मित्रता।'],
  ['गण (6 अंक)', 'स्वभाव — देव, मनुष्य, राक्षस गण मेल।'],
  ['भकूट (7 अंक)', 'प्रेम व आयु-सुख संबंधी मेल।'],
  ['नाड़ी (8 अंक)', 'संतान व आनुवंशिक अनुकूलता — सर्वाधिक महत्वपूर्ण।'],
];

const FAQS = [
  {
    q: 'कितने गुण मिलने पर विवाह उचित माना जाता है?',
    a: 'सामान्यतः 36 में से 18 या अधिक गुण शुभ माने जाते हैं। परंतु केवल अंक पर्याप्त नहीं — नाड़ी दोष, भकूट दोष और मंगल दोष की स्थिति निर्णायक होती है, इसलिए पूर्ण विश्लेषण विशेषज्ञ से कराना श्रेष्ठ है।',
  },
  {
    q: 'मंगल दोष क्या है और क्या वह सदैव बाधा बनता है?',
    a: 'लग्न, चतुर्थ, सप्तम, अष्टम या द्वादश भाव में मंगल होने पर मंगल दोष कहते हैं। अनेक परिहार हैं — दोनों की कुंडलियों में दोष होना, जूपिटर की दृष्टि आदि। हमारा मिलान टूल दोष व संभावित परिहार दोनों दिखाता है।',
  },
  {
    q: 'नाड़ी दोष क्यों सबसे भारी माना जाता है?',
    a: 'नाड़ी (8 अंक) संतान-सुख और शारीरिक अनुकूलता से जुड़ी है। दोनों की नाड़ी समान होने पर शास्त्र विशेष परीक्षण व परिहार सुझाते हैं — इसीलिए उच्च अंक के बावजूद नाड़ी असंगति पर विशेषज्ञ की राय लेनी चाहिए।',
  },
  {
    q: 'क्या नाम से भी मिलान हो सकता है?',
    a: 'नाम-गण मिलान सांकेतिक सुविधा है, परंतु शास्त्र-सम्मत पूर्ण विश्लेषण जन्म तिथि-समय-स्थान से बनी ग्रह-कुंडली पर ही होता है। सटीक परिणाम हेतु जन्म विवरण से मिलान करें।',
  },
];

export default function KundliMatchingPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10">
      <SeoLandingHero
        title="निःशुल्क"
        highlight="कुंडली मिलान — 36 गुण"
        description="वर-वधू की जन्मपत्रिका द्वारा अष्टकूट (Ashtakoota) विधि से संपूर्ण गुण मिलान — 36 में से प्राप्त गुण, प्रत्येक कूट का अलग विवरण, मंगल दोष व उसके परिहार, तथा नाड़ी-भकूट जैसे महत्वपूर्ण दोषों की स्पष्ट जाँच।"
        primaryCta="अभी गुण मिलान करें"
        primaryHref="/tools/matchmaking"
        points={[
          '36 गुणों का पूर्ण अष्टकूट विश्लेषण',
          'मंगल दोष व परिहार की जाँच',
          'नाड़ी-भकूट दोष स्पष्ट निर्देश',
          'जन्म विवरण से सटीक ग्रह-कुंडली मेल',
        ]}
      />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground sm:text-2xl">आठ कूट और उनके अंक</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {KOOTAS.map(([name, body]) => (
            <div key={name} className="rounded-xl border border-line bg-surface/40 p-4">
              <h3 className="text-sm font-bold text-amber-300">{name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-soft">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-6 text-center">
        <h2 className="text-lg font-bold text-foreground">अंक मिल गए? अब विशेषज्ञ की दृष्टि डालें</h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-text-soft">
          गुण-अंक केवल आरंभिक सोपान है। विवाह का निर्णय लेने से पूर्व सत्यापित ज्योतिषी से दोनों
          कुंडलियों का समग्र मिलान — दशा, सप्तम भाव व परिहार — कराएँ।
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Link
            href="/astrologers?specialty=विवाह%20एवं%20मिलान"
            className="rounded-xl bg-accent px-5 py-2 text-sm font-bold text-accent-contrast hover:bg-accent-strong"
          >
            विवाह-विशेषज्ञ ज्योतिषी देखें
          </Link>
          <Link
            href="/tools/matchmaking"
            className="rounded-xl border border-line-strong px-5 py-2 text-sm font-semibold text-foreground hover:border-amber-500"
          >
            मिलान टूल खोलें
          </Link>
        </div>
      </section>

      <PageFaqSection heading="कुंडली मिलान — सामान्य प्रश्न" faqs={FAQS} />
    </main>
  );
}
