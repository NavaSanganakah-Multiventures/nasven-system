'use client';

import { ArrowRight } from 'lucide-react';

const work = [
  {
    title: 'प्रश्न और स्रोत',
    detail: 'समस्या, उपलब्ध प्रमाण और ज्ञान की उत्पत्ति को पहले स्पष्ट करते हैं।',
  },
  {
    title: 'शोध और परीक्षण',
    detail: 'AI methods, गणना और मानवीय समीक्षा को मापने योग्य कसौटियों पर जाँचते हैं।',
  },
  {
    title: 'उपयोगी तकनीक',
    detail: 'जाँचे हुए काम को software, APIs और उत्पादों का रूप देते हैं।',
  },
];

export function Hero() {
  return (
    <section
      id="hero-section"
      lang="hi"
      aria-labelledby="hero-headline"
      className="relative border-b border-line bg-background pt-32 pb-20 sm:pt-40 sm:pb-24"
    >
      <div className="mx-auto grid max-w-[1200px] gap-16 px-5 sm:px-8 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-7">
          <h1
            id="hero-headline"
            className="max-w-[14ch] text-[clamp(2.5rem,5vw,4.75rem)] font-bold leading-[1.12] tracking-[-0.03em] text-foreground"
          >
            AI और गहन तकनीक में <span className="text-accent">शोध व नवाचार</span>।
          </h1>
          <p
            id="hero-subheadline"
            className="mt-7 max-w-[64ch] text-base leading-relaxed text-text-soft sm:text-lg"
          >
            NASVEN का प्राथमिक कार्य AI systems और गहन प्रौद्योगिकी में मूल शोध, इंजीनियरिंग और उत्पाद विकास है।
            मानव विशेषज्ञता, स्रोत-आधारित ज्ञान और परीक्षण के माध्यम से हम उपयोगी software और उत्पाद विकसित करने की दिशा में काम करते हैं।
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href="#ecosystem" className="ns-btn ns-btn-accent w-full sm:w-auto">
              उत्पाद देखें <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <a
              id="hero-secondary-cta"
              href="#contact"
              className="ns-btn ns-btn-ghost w-full sm:w-auto"
            >
              शोध सहयोग पर बात करें
            </a>
          </div>
          <p className="mt-10 max-w-[65ch] border-t border-line pt-5 text-sm leading-relaxed text-text-soft">
            वैदिक विज्ञान (Vedic Science) और भारतीय ज्ञान प्रणालियाँ (IKS) हमारे मूल और सतत् शोध-क्षेत्र हैं —
            जिनमें ज्योतिष गणित, संस्कृत भाषा और संरचित ज्ञान शामिल हैं। परंपरागत स्रोत और शोध-परिकल्पना को
            स्वतंत्र वैज्ञानिक प्रमाण से अलग रखते हैं।
          </p>
          <p className="mt-4 text-xs leading-relaxed text-text-soft">
            NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED का प्रौद्योगिकी ब्रांड
          </p>
        </div>

        <aside
          aria-label="शोध से उत्पाद तक की कार्यपद्धति"
          className="border-t border-line-strong bg-surface px-6 py-7 sm:px-8 lg:col-span-5 lg:border-y"
        >
          <h2 className="text-xl font-semibold text-foreground">शोध से उत्पाद तक</h2>
          <p className="mt-2 text-sm leading-relaxed text-text-soft">
            हर विचार को उसकी स्थिति और प्रमाण के साथ समझना हमारी कार्यपद्धति है।
          </p>
          <ol className="mt-6">
            {work.map((step, index) => (
              <li key={step.title} className="flex gap-4 border-t border-line py-5 first:border-t-0 first:pt-0">
                <span className="font-mono text-sm tabular-nums text-accent" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-text-soft">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
