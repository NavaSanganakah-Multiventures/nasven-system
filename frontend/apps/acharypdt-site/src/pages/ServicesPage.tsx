import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, MessageCircle, ShieldCheck, Video } from 'lucide-react';
import SEO, { serviceSchema } from '../components/SEO';
import { PageHero, Reveal, SectionHeading } from '../components/ui';
import { CtaSection, ProcessSection } from '../components/HomeSections';
import { openWhatsApp } from '../lib/contact';
import { DISCLAIMER, SERVICES, SITE } from '../data/site';

export default function ServicesPage() {
  return (
    <>
      <SEO
        title="सेवाएँ | कुंडली, ज्योतिष परामर्श, मुहूर्त एवं वास्तु"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी की ज्योतिषीय सेवाएँ — जन्म-कुंडली विश्लेषण, वैदिक ज्योतिष परामर्श, मुहूर्त निर्धारण, वास्तु परामर्श, विवाह मिलान और वार्षिक फल।"
        canonicalPath="/services"
        jsonLd={serviceSchema}
      />

      <main>
        <PageHero
          eyebrow="सेवाएँ"
          title={
            <>
              ज्योतिषीय सेवाएँ,
              <br />
              <span className="text-maroon">शास्त्र और गणना के साथ</span>
            </>
          }
          description="हर सेवा व्यक्तिगत ध्यान, सटीक गणना और स्पष्ट संवाद पर आधारित है। आप ऑनलाइन या यज्ञ आश्रम में ऑफलाइन परामर्श चुन सकते हैं।"
        >
          <Link to="/booking" className="btn-primary">
            परामर्श बुक करें
            <ArrowRight size={16} />
          </Link>
          <button
            type="button"
            onClick={() => openWhatsApp('नमस्ते आचार्य जी, मुझे सेवाओं और शुल्क की जानकारी चाहिए।')}
            className="btn-outline"
          >
            <MessageCircle size={16} />
            शुल्क पूछें
          </button>
        </PageHero>

        <section className="py-20 sm:py-24">
          <div className="container-page">
            <SectionHeading
              eyebrow="विस्तृत सेवाएँ"
              title={
                <>
                  आपकी आवश्यकता के अनुसार <span className="text-maroon">मार्गदर्शन</span>
                </>
              }
              description="नीचे दी गई सेवाएँ एक-दूसरे से जुड़ी हैं; आवश्यकता पड़ने पर आचार्य जी उपयुक्त सेवा सुझाते हैं।"
            />

            <div className="mt-12 grid gap-6 lg:grid-cols-2">
              {SERVICES.map((service, index) => {
                const Icon = service.icon;
                return (
                  <Reveal key={service.slug} delay={index * 0.04}>
                    <article className="flex h-full flex-col rounded-[1.75rem] border border-ink/10 bg-surface/70 p-7 sm:p-8">
                      <div className="flex items-start justify-between gap-4">
                        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cream text-maroon">
                          <Icon size={25} />
                        </span>
                        <div className="flex flex-wrap justify-end gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                            <Clock size={12} />
                            {service.duration}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-soft">
                            <Video size={12} />
                            ऑनलाइन/ऑफलाइन
                          </span>
                        </div>
                      </div>

                      <h2 className="mt-6 text-3xl text-ink">{service.title}</h2>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-saffron">
                        {service.subtitle}
                      </p>
                      <p className="mt-4 text-sm leading-relaxed text-ink-soft">{service.description}</p>

                      <div className="mt-6 rounded-2xl bg-cream/70 p-5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-soft/70">
                          क्या शामिल है
                        </p>
                        <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {service.includes.map((item) => (
                            <li key={item} className="flex items-start gap-2 text-sm text-ink-soft">
                              <Check size={14} className="mt-1 shrink-0 text-forest" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-5">
                        <p className="text-xs text-ink-soft">
                          शुल्क एवं समय — WhatsApp पर स्पष्ट जानकारी।
                        </p>
                        <Link to="/booking" className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon">
                          बुक करें
                          <ArrowRight size={14} />
                        </Link>
                      </div>
                    </article>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <ProcessSection />

        <section className="pb-20 sm:pb-24">
          <div className="container-page">
            <div className="grid gap-6 rounded-[2rem] border border-ink/10 bg-cream/60 p-7 sm:p-9 lg:grid-cols-2">
              <div>
                <p className="eyebrow">परामर्श के लिए तैयारी</p>
                <h2 className="display mt-3 text-3xl text-ink">क्या जानकारी साथ रखें?</h2>
                <ul className="mt-5 space-y-3 text-sm text-ink-soft">
                  {[
                    'जन्म तिथि (दिन, माह, वर्ष)',
                    'जन्म का सटीक समय (जितना संभव हो)',
                    'जन्म स्थान (नगर/गाँव, जिला, राज्य)',
                    'अपने मुख्य प्रश्न या चिंता के विषय',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check size={15} className="mt-0.5 shrink-0 text-forest" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-gold/25 bg-ivory/80 p-6">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={19} className="text-forest" />
                  <h3 className="text-xl text-ink">गोपनीयता एवं नैतिकता</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  आपकी जन्म-जानकारी और परामर्श विवरण पूर्णतः गोपनीय रहते हैं। परामर्श में
                  भय या दबाव के आधार पर महँगे उपाय नहीं सुझाए जाते।
                </p>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft/80">{DISCLAIMER}</p>
                <a href={`tel:${SITE.phoneRaw}`} className="btn-outline mt-5 w-full">
                  {SITE.phone}
                </a>
              </div>
            </div>
          </div>
        </section>

        <CtaSection />
      </main>
    </>
  );
}
