'use client';

import { ArrowRight } from 'lucide-react';
import { Button, buttonClassName } from '@nasven/ui';

type HeroProps = {
  onExploreEcosystem: () => void;
};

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

export function Hero({ onExploreEcosystem }: HeroProps) {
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
            AI और गहन तकनीक में <span className="text-accent">शोध</span>, फिर उपयोगी उत्पाद।
          </h1>
          <p
            id="hero-subheadline"
            className="mt-7 max-w-[64ch] text-base leading-relaxed text-text-soft sm:text-lg"
          >
            NASVEN का कार्यक्षेत्र AI systems, computational science और भारतीय ज्ञान प्रणालियाँ हैं।
            हम मानवीय विशेषज्ञता और सत्यापित गणना के साथ शोध को software और उत्पाद विकास से जोड़ते हैं।
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              onClick={onExploreEcosystem}
              className="w-full sm:w-auto"
            >
              उत्पाद देखें <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
            <a
              id="hero-secondary-cta"
              href="#contact"
              className={`${buttonClassName('ghost')} w-full sm:w-auto`}
            >
              शोध सहयोग पर बात करें
            </a>
          </div>
          <p className="mt-10 max-w-[65ch] border-t border-line pt-5 text-sm leading-relaxed text-muted">
            Vedic और Indian Knowledge Systems हमारे शोध का केंद्रीय हिस्सा हैं — जिनमें
            Jyotish गणित, Sanskrit भाषा और संरचित ज्ञान शामिल हैं।
          </p>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED का प्रौद्योगिकी ब्रांड
          </p>
        </div>

        <aside
          aria-label="शोध से उत्पाद तक की कार्यपद्धति"
          className="border-t border-line-strong bg-surface px-6 py-7 sm:px-8 lg:col-span-5 lg:border-y"
        >
          <h2 className="text-xl font-semibold text-foreground">शोध से उत्पाद तक</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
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
                  <p className="mt-1 text-sm leading-relaxed text-muted">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}
