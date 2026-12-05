import Link from 'next/link';
import type { IstDateInfo } from '@/lib/seo';
import type { PanchangResult } from '@/lib/types';
import type { AdvancedMuhurtaData } from '@/lib/server-daily';
import {
  buildPanchangFaqJsonLd,
  buildPanchangFaqs,
  formatIstTime,
} from '@/lib/panchang-seo';

function range(start?: string, end?: string): string {
  if (!start || !end) return '—';
  return `${formatIstTime(start)} – ${formatIstTime(end)}`;
}

/**
 * Server-rendered explanatory content + FAQPage schema for the panchang page.
 * This is what gives the route real, indexable Hindi content beyond the cards.
 */
export default function PanchangSeoContent({
  ist,
  panchang,
  muhurat,
}: {
  ist: IstDateInfo;
  panchang: PanchangResult | null;
  muhurat: AdvancedMuhurtaData | null;
}) {
  const faqs = buildPanchangFaqs(panchang, muhurat);
  const faqJsonLd = buildPanchangFaqJsonLd(faqs);
  const rahu = muhurat?.timings?.rahuKaal;
  const abhijit = muhurat?.timings?.abhijitMuhurta;
  const brahma = muhurat?.timings?.brahmaMuhurta;

  return (
    <section className="mt-12 space-y-8 border-t border-line pt-8" aria-labelledby="panchang-guide">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />

      <div className="space-y-3">
        <h2 id="panchang-guide" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          आज का पंचांग: {ist.hindiDate}
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          {ist.weekdayHindi} के दिन का यह पंचांग शुद्ध दृक्-गणित से बनाया गया है। तिथि, नक्षत्र, योग,
          करण और वार — ये पंचांग के पाँच अंग हैं। इनके साथ सूर्योदय, सूर्यास्त, चंद्रोदय, चंद्रास्त,
          राहुकाल, अभिजीत मुहूर्त और ब्रह्म मुहूर्त भी दिए गए हैं, ताकि दिन की योजना शास्त्रीय काल-विधान
          के अनुसार बन सके।
        </p>
        <p className="text-sm leading-relaxed text-muted">
          पंचांग केवल कैलेंडर नहीं, बल्कि सूर्य और चंद्रमा की वास्तविक गति पर आधारित काल-गणना है। इसीलिए
          हर शहर के सूर्योदय-सूर्यास्त के अनुसार राहुकाल, चौघड़िया और मुहूर्त के समय थोड़े बदल जाते हैं।
          ऊपर दिए फ़ॉर्म से अपना दिनांक और शहर चुनकर स्थानीय पंचांग देख सकते हैं।
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-line bg-surface/70 p-5">
          <h3 className="text-sm font-semibold text-accent">आज की तिथि</h3>
          <p className="mt-1 text-lg font-bold text-foreground">
            {panchang ? `${panchang.tithi.name} (${panchang.tithi.paksha})` : 'उपलब्ध नहीं'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            तिथि चंद्रमा और सूर्य के देशांतर के अंतर से निकलती है। शुक्ल पक्ष में चंद्रमा बढ़ता है और
            कृष्ण पक्ष में घटता है।
          </p>
        </article>

        <article className="rounded-xl border border-line bg-surface/70 p-5">
          <h3 className="text-sm font-semibold text-accent">आज का नक्षत्र</h3>
          <p className="mt-1 text-lg font-bold text-foreground">
            {panchang ? panchang.nakshatra.name : 'उपलब्ध नहीं'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            चंद्रमा जिस नक्षत्र में भोग कर रहा है, वही दिन का नक्षत्र कहलाता है। नक्षत्र से ही तारा-बल,
            नाम-अक्षर और शुभ कार्यों का चयन किया जाता है।
          </p>
        </article>

        <article className="rounded-xl border border-line bg-surface/70 p-5">
          <h3 className="text-sm font-semibold text-accent">योग और करण</h3>
          <p className="mt-1 text-lg font-bold text-foreground">
            {panchang ? `${panchang.yoga.name} • ${panchang.karana.name}` : 'उपलब्ध नहीं'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            सूर्य और चंद्रमा के योग से नित्य योग बनता है; करण तिथि के आधे भाग की गणना है। ये दोनों
            मुहूर्त-शुद्धि में सहायक होते हैं।
          </p>
        </article>

        <article className="rounded-xl border border-line bg-surface/70 p-5">
          <h3 className="text-sm font-semibold text-accent">सूर्योदय और सूर्यास्त</h3>
          <p className="mt-1 text-lg font-bold text-foreground">
            {panchang
              ? `${formatIstTime(panchang.dailyTiming.sunrise)} – ${formatIstTime(panchang.dailyTiming.sunset)}`
              : 'उपलब्ध नहीं'}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            सूर्योदय से ही वैदिक दिन आरंभ होता है। राहुकाल, चौघड़िया और होरा की गणना भी सूर्योदय-सूर्यास्त
            के बीच के समय पर आधारित होती है।
          </p>
        </article>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">आज का शुभ काल</h2>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <dt className="text-xs font-medium text-muted">राहुकाल (वर्जित)</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {rahu ? range(rahu.start, rahu.end) : '—'}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <dt className="text-xs font-medium text-muted">अभिजीत मुहूर्त</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {abhijit ? range(abhijit.start, abhijit.end) : '—'}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-surface/70 p-4">
            <dt className="text-xs font-medium text-muted">ब्रह्म मुहूर्त</dt>
            <dd className="mt-1 text-sm font-semibold text-foreground">
              {brahma ? range(brahma.start, brahma.end) : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">पंचांग कैसे पढ़ें?</h2>
        <p className="text-sm leading-relaxed text-muted">
          पंचांग पढ़ते समय पहले तिथि देखें, फिर नक्षत्र और योग। यदि तिथि और नक्षत्र शुभ कार्य के लिए
          अनुकूल हैं, तो अगला चरण राहुकाल और चौघड़िया का होता है। राहुकाल में विवाह, गृह-प्रवेश, नई
          खरीद या शुभ आरंभ टालें। अभिजीत मुहूर्त में सामान्य शुभ कार्य किए जा सकते हैं, जबकि ब्रह्म
          मुहूर्त को ध्यान, साधना और अध्ययन के लिए सर्वोत्तम माना गया है।
        </p>
        <p className="text-sm leading-relaxed text-muted">
          ध्यान रखें कि पंचांग स्थानीय समय पर आधारित होता है। एक ही दिन में दिल्ली, मुंबई और कोलकाता
          के सूर्योदय में अंतर होने से मुहूर्त के समय भी बदलते हैं। इसलिए शुभ कार्य से पहले अपने शहर
          का पंचांग देखें और आवश्यक हो तो आचार्य से परामर्श करें।
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold text-foreground">आज के पंचांग से जुड़े प्रश्न</h2>
        <dl className="space-y-4">
          {faqs.map((item) => (
            <div key={item.question}>
              <dt className="text-sm font-semibold text-foreground">{item.question}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { href: '/tools/choghadiya', label: 'आज का चौघड़िया व राहुकाल' },
          { href: '/tools/muhurat', label: 'विवाह मुहूर्त गणना' },
          { href: '/tools/ephemeris', label: 'दैनिक ग्रह स्पष्ट' },
          { href: '/tools/transit', label: 'आज का गोचर' },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted transition hover:border-accent/40 hover:text-accent"
          >
            {link.label}
          </Link>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-muted">
        स्रोत: सूर्य-चंद्रमा की दृक्-गणना (astronomy-engine) एवं वैदिक पंचांग परंपरा। समस्त समय भारतीय
        मानक समय (IST) में।
      </p>
    </section>
  );
}
