import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  MessageCircle,
  Phone,
  Quote,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Emblem, KundliChart, OrbitMark } from './Emblem';
import { Reveal, SectionHeading } from './ui';
import { openWhatsApp } from '../lib/contact';
import {
  APPROACH,
  FAQS,
  PROCESS,
  SERVICES,
  SITE,
  STATS,
  TESTIMONIALS,
  TRUST_POINTS,
  WHY_US,
} from '../data/site';

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 pattern-grid opacity-50" />
      <div className="pointer-events-none absolute -left-32 top-24 h-80 w-80 rounded-full bg-saffron/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-maroon/10 blur-3xl" />

      <div className="container-page relative grid items-center gap-14 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold/30 bg-cream/70 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-maroon">
            <Sparkles size={13} className="text-gold" />
            वैदिक ज्योतिष · खगोलीय गणित
          </div>

          <h1 className="display text-5xl text-ink sm:text-6xl lg:text-[4.4rem]">
            आचार्य पंडित
            <br />
            <span className="text-maroon">धीरेन्द्र त्रिपाठी</span>
          </h1>

          <p className="mt-5 font-deva text-xl text-ink-soft sm:text-2xl">
            वैदिक ज्योतिषाचार्य एवं खगोलीय गणितज्ञ
          </p>

          <p className="mt-6 max-w-xl text-[1.05rem] leading-[1.85] text-ink-soft">
            ग्रह-नक्षत्रों की गणितीय सटीकता और वैदिक परंपरा की आध्यात्मिक दृष्टि — कुंडली,
            मुहूर्त, वास्तु और जीवन-मार्गदर्शन के लिए एक विश्वसनीय साधना-स्थल।
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/booking" className="btn-primary">
              परामर्श बुक करें
              <ArrowRight size={17} />
            </Link>
            <button
              type="button"
              onClick={() => openWhatsApp('नमस्ते आचार्य जी, मैं परामर्श के बारे में जानकारी चाहता/चाहती हूँ।')}
              className="btn-outline"
            >
              <MessageCircle size={17} />
              WhatsApp पर पूछें
            </button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-ink-soft">
            {['गोपनीय परामर्श', 'ऑनलाइन एवं ऑफलाइन', 'हिंदी एवं अंग्रेज़ी'].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check size={13} className="text-forest" />
                {item}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto w-full max-w-md lg:max-w-none"
        >
          <div className="absolute -inset-6 flex items-center justify-center text-gold/30">
            <OrbitMark className="slow-spin h-[115%] w-[115%]" />
          </div>

          <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-cream p-5 shadow-[0_35px_80px_-45px] shadow-foreground/70 sm:p-7">
            <div className="flex items-center justify-between border-b border-ink/10 pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-saffron">जन्म-कुंडली</p>
                <p className="mt-1 font-deva text-sm text-ink">ग्रह · भाव · दशा</p>
              </div>
              <span className="text-maroon">
                <Emblem className="h-9 w-9" />
              </span>
            </div>

            <div className="relative mt-4 aspect-square overflow-hidden rounded-2xl border border-gold/20 bg-ivory/80">
              <div className="absolute inset-0 pattern-dots opacity-40" />
              <KundliChart className="relative h-full w-full p-4" />
            </div>

            <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-maroon px-4 py-3 text-ivory">
              <div>
                <p className="text-[9px] uppercase tracking-[0.24em] text-ivory/60">गणना का आधार</p>
                <p className="mt-0.5 font-deva text-sm">शुद्ध पंचांग एवं ग्रह-स्थिति</p>
              </div>
              <ShieldCheck size={22} className="shrink-0 text-gold-light" />
            </div>
          </div>

          <div className="float-soft absolute -bottom-5 -left-4 rounded-2xl border border-ink/10 bg-ivory px-4 py-3 shadow-lg sm:-left-8">
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft">अनुभव</p>
            <p className="font-serif text-2xl font-semibold text-maroon">5+ वर्ष</p>
          </div>

          <div className="absolute -right-3 top-10 rounded-2xl border border-gold/30 bg-ivory/95 px-4 py-2.5 text-right shadow-lg sm:-right-6">
            <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft">परामर्श</p>
            <p className="font-serif text-xl font-semibold text-ink">1000+</p>
          </div>
        </motion.div>
      </div>

      <div className="border-y border-ink/10 bg-cream/60">
        <div className="container-page grid gap-3 py-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_POINTS.map((point) => (
            <p key={point} className="flex items-center gap-2 text-xs font-medium text-ink-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              {point}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

export function IntroSection() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page grid items-center gap-14 lg:grid-cols-2">
        <Reveal>
          <SectionHeading
            eyebrow="परिचय"
            title={
              <>
                परंपरा और गणित का
                <br />
                <span className="text-maroon">संगम</span>
              </>
            }
            description="ज्योतिष केवल भविष्यवाणी नहीं — ग्रहों की गणितीय स्थिति, शास्त्रीय व्याख्या और मानव-जीवन के संकेतों का सूक्ष्म अध्ययन है।"
          />
          <div className="mt-7 space-y-5 prose-hi">
            <p>
              आचार्य पंडित धीरेन्द्र त्रिपाठी मध्य प्रदेश के राजगढ़ जिले, ब्यावरा से जुड़े एक
              वैदिक ज्योतिषाचार्य और खगोलीय गणितज्ञ हैं। उनका कार्य-क्षेत्र ज्योतिष को केवल
              भविष्यवाणी तक सीमित न रखकर ग्रहों की वास्तविक स्थिति, पंचांग-गणना और शास्त्रीय
              व्याख्या के संगम के रूप में स्थापित करना है।
            </p>
            <p>
              वे माँ काली मंदिर, यज्ञ आश्रम से जुड़े हैं और वहाँ वैदिक परंपरा, यज्ञ तथा
              आध्यात्मिक मार्गदर्शन की सेवा करते हैं। साथ ही वे नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि.
              के संस्थापक एवं निदेशक हैं तथा भारतीय ज्ञान-परंपरा और संस्कृत शास्त्रों के शोध से जुड़े हैं।
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/about" className="btn-outline">
              पूरा परिचय पढ़ें
              <ArrowRight size={16} />
            </Link>
            <Link to="/services" className="btn-ghost">
              सेवाएँ देखें
              <ArrowUpRight size={16} />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="relative">
          <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-maroon p-8 text-ivory shadow-[0_30px_70px_-45px] shadow-maroon/90 sm:p-10">
            <div className="pointer-events-none absolute inset-0 pattern-dots opacity-10" />
            <div className="relative">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-gold-light">आचार्य परिचय</p>
                  <p className="mt-3 font-deva text-2xl leading-snug">
                    आचार्य पंडित
                    <br />
                    धीरेन्द्र त्रिपाठी
                  </p>
                </div>
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-gold-light/40 bg-ivory/5">
                  <span className="font-deva text-4xl text-gold-light">आ</span>
                </div>
              </div>

              <div className="mt-8 space-y-4 border-t border-ivory/15 pt-6 text-sm">
                {[
                  ['स्थान', 'यज्ञ आश्रम, ब्यावरा (म.प्र.)'],
                  ['संस्था', 'नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि.'],
                  ['भूमिका', 'संस्थापक एवं निदेशक'],
                  ['विशेषता', 'वैदिक ज्योतिष · खगोलीय गणित'],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4">
                    <span className="text-ivory/55">{label}</span>
                    <span className="text-right font-medium text-ivory">{value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-2xl bg-ivory/5 p-5">
                <p className="font-serif text-lg italic leading-relaxed text-ivory/85">
                  “गणना से ग्रहों की स्थिति स्पष्ट होती है, और शास्त्र से उसका अर्थ। दोनों के
                  संतुलन से ही सही मार्गदर्शन संभव है।”
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STATS.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-ink/10 bg-surface/60 p-4 text-center">
                <p className="font-serif text-2xl font-semibold text-maroon">{stat.value}</p>
                <p className="mt-1 text-[10px] leading-snug text-ink-soft">{stat.label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function ServicesSection() {
  return (
    <section className="border-y border-ink/10 bg-cream/50 py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="सेवाएँ"
            title={
              <>
                ज्योतिषीय <span className="text-maroon">मार्गदर्शन</span>
              </>
            }
            description="हर सेवा शास्त्रीय विधि, सटीक गणना और व्यक्तिगत संवाद पर आधारित है।"
          />
          <Link to="/services" className="btn-outline shrink-0">
            सभी सेवाएँ
            <ArrowRight size={16} />
          </Link>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service, index) => {
            const Icon = service.icon;
            return (
              <Reveal key={service.slug} delay={index * 0.05}>
                <Link
                  to="/services"
                  className="group flex h-full flex-col rounded-[1.75rem] border border-ink/10 bg-surface/70 p-7 transition-all duration-300 hover:-translate-y-1 hover:border-maroon/25 hover:shadow-[0_24px_50px_-35px] shadow-maroon/55"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream text-maroon transition-colors group-hover:bg-maroon group-hover:text-ivory">
                      <Icon size={22} />
                    </span>
                    <span className="rounded-full bg-cream px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
                      {service.duration}
                    </span>
                  </div>
                  <h3 className="mt-6 text-2xl text-ink">{service.title}</h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-saffron">
                    {service.subtitle}
                  </p>
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-ink-soft">{service.description}</p>
                  <span className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-maroon">
                    विस्तार से जानें
                    <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ApproachSection() {
  return (
    <section className="relative overflow-hidden bg-maroon py-20 text-ivory sm:py-28">
      <div className="pointer-events-none absolute inset-0 pattern-dots opacity-10" />
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-gold-light/15" />
      <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full border border-gold-light/10" />

      <div className="container-page relative">
        <SectionHeading
          light
          align="center"
          eyebrow="हमारी पद्धति"
          title={
            <>
              गणना से <span className="text-gold-light">मार्गदर्शन</span> तक
            </>
          }
          description="हर परामर्श चार स्पष्ट चरणों से गुज़रता है — अनुमान नहीं, एक शास्त्रीय प्रक्रिया।"
        />

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {APPROACH.map((step, index) => {
            const Icon = step.icon;
            return (
              <Reveal key={step.step} delay={index * 0.07}>
                <div className="relative h-full rounded-[1.5rem] border border-ivory/15 bg-ivory/5 p-6 backdrop-blur-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold-light/15 text-gold-light">
                      <Icon size={20} />
                    </span>
                    <span className="font-serif text-3xl text-ivory/20">{step.step}</span>
                  </div>
                  <h3 className="mt-5 text-xl text-ivory">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ivory/65">{step.text}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ProcessSection() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="परामर्श प्रक्रिया"
          title={
            <>
              शुरुआत से <span className="text-maroon">मार्गदर्शन</span> तक
            </>
          }
          description="सरल, स्पष्ट और आपकी सुविधा के अनुसार।"
        />

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROCESS.map((step, index) => (
            <Reveal key={step.title} delay={index * 0.06}>
              <div className="relative h-full rounded-[1.5rem] border border-ink/10 bg-surface/60 p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-maroon text-sm font-bold text-ivory">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.text}</p>
                {index < PROCESS.length - 1 ? (
                  <span className="absolute -right-3 top-10 hidden text-gold lg:block">→</span>
                ) : null}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WhySection() {
  return (
    <section className="border-y border-ink/10 bg-cream/50 py-20 sm:py-28">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <SectionHeading
              eyebrow="क्यों आचार्य जी"
              title={
                <>
                  विश्वास के
                  <br />
                  <span className="text-maroon">छह आधार</span>
                </>
              }
              description="ज्योतिष में श्रद्धा और विवेक, दोनों आवश्यक हैं। यहाँ आपको मिलता है शास्त्र का सम्मान और स्पष्ट संवाद।"
            />
            <div className="mt-8 rounded-2xl border border-gold/30 bg-ivory/70 p-5">
              <p className="flex items-start gap-3 text-sm leading-relaxed text-ink-soft">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-forest" />
                आपकी जानकारी और परामर्श पूर्णतः गोपनीय। कोई डर, कोई दबाव और कोई अनावश्यक
                महँगा उपाय नहीं।
              </p>
            </div>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-2">
            {WHY_US.map((item, index) => (
              <Reveal key={item.title} delay={index * 0.04}>
                <div className="h-full rounded-2xl border border-ink/10 bg-surface/70 p-5">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cream text-maroon">
                      <Check size={14} />
                    </span>
                    <h3 className="text-lg text-ink">{item.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading
          align="center"
          eyebrow="अनुभव"
          title={
            <>
              मार्गदर्शन पाने वालों के <span className="text-maroon">शब्द</span>
            </>
          }
        />

        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((testimonial, index) => (
            <Reveal key={testimonial.author} delay={index * 0.07}>
              <figure className="flex h-full flex-col rounded-[1.75rem] border border-ink/10 bg-surface/65 p-7">
                <Quote size={26} className="text-gold/60" />
                <blockquote className="mt-5 flex-1 font-serif text-xl leading-relaxed text-ink/85">
                  “{testimonial.text}”
                </blockquote>
                <figcaption className="mt-7 border-t border-ink/10 pt-5">
                  <p className="font-semibold text-ink">{testimonial.author}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-ink-soft">
                    {testimonial.role}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal>
          <SectionHeading
            eyebrow="सामान्य प्रश्न"
            title={
              <>
                आपके <span className="text-maroon">प्रश्न</span>
              </>
            }
            description="परामर्श से जुड़ी आम जिज्ञासाओं के स्पष्ट उत्तर।"
          />
          <div className="mt-8 rounded-2xl border border-ink/10 bg-cream/70 p-5">
            <p className="text-sm leading-relaxed text-ink-soft">
              कोई और प्रश्न है? सीधे WhatsApp पर पूछें — आचार्य जी की टीम मार्गदर्शन करेगी।
            </p>
            <button
              type="button"
              onClick={() => openWhatsApp('नमस्ते, मेरा एक प्रश्न है —')}
              className="btn-primary mt-4 w-full sm:w-auto"
            >
              <MessageCircle size={16} />
              WhatsApp पर पूछें
            </button>
          </div>
        </Reveal>

        <div className="space-y-3">
          {FAQS.map((faq, index) => (
            <Reveal key={faq.q} delay={index * 0.04}>
              <details className="group rounded-2xl border border-ink/10 bg-surface/65 px-5 py-4 open:border-maroon/25 open:bg-surface">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <ChevronDown
                    size={18}
                    className="shrink-0 text-gold transition-transform duration-300 group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{faq.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaSection() {
  return (
    <section className="pb-20 sm:pb-28">
      <div className="container-page">
        <div className="relative overflow-hidden rounded-[2rem] bg-maroon px-6 py-14 text-center text-ivory sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute inset-0 pattern-dots opacity-10" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-gold-light/20" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full border border-gold-light/15" />
          <div className="relative mx-auto max-w-2xl">
            <p className="eyebrow text-gold-light">पहला कदम</p>
            <h2 className="display mt-4 text-4xl sm:text-5xl">
              अपनी कुंडली से <span className="text-gold-light">संवाद</span> शुरू करें
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ivory/70">
              सटीक जन्म-विवरण के साथ परामर्श बुक करें। आपकी जानकारी गोपनीय रहेगी और
              मार्गदर्शन सरल भाषा में मिलेगा।
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/booking" className="btn bg-ivory text-maroon hover:bg-gold-light">
                परामर्श बुक करें
                <ArrowRight size={17} />
              </Link>
              <a href={`tel:${SITE.phoneRaw}`} className="btn border border-ivory/25 text-ivory hover:bg-ivory/10">
                <Phone size={16} />
                {SITE.phone}
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
