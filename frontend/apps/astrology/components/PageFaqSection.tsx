import React from 'react';

export interface FaqItem {
  q: string;
  a: string;
}

/**
 * Page-specific FAQ block with schema.org FAQPage JSON-LD (the site-wide
 * SeoFaqSection stays on tool pages; this one is for landing routes).
 * Server component — zero client JS.
 */
export default function PageFaqSection({ heading, faqs }: { heading: string; faqs: FaqItem[] }) {
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <section className="space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
      />
      <h2 className="text-xl font-bold text-white sm:text-2xl">{heading}</h2>
      <div className="space-y-3">
        {faqs.map((item) => (
          <details
            key={item.q}
            className="group rounded-xl border border-slate-800 bg-slate-900/40 p-4 [&_summary::-webkit-details-marker]:hidden"
          >
            <summary className="cursor-pointer list-none text-sm font-semibold text-white transition group-open:text-amber-300">
              {item.q}
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
