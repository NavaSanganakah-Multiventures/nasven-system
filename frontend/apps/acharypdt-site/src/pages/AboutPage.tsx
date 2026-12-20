import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Compass, Landmark, Orbit, ShieldCheck, Sparkles, Star } from 'lucide-react';
import SEO, { personSchema } from '../components/SEO';
import { PageHero, Reveal, SectionHeading } from '../components/ui';
import { Emblem, OrbitMark } from '../components/Emblem';
import { SITE, STATS } from '../data/site';

const JOURNEY = [
  {
    title: 'मूल — ब्यावरा, राजगढ़ (म.प्र.)',
    text: 'मध्य प्रदेश के राजगढ़ जिले से जुड़ाव, माँ काली मंदिर और यज्ञ आश्रम की वैदिक परंपरा में संस्कार।',
  },
  {
    title: 'साधना — ज्योतिष एवं संस्कृत',
    text: 'वैदिक ज्योतिष, पंचांग, संस्कृत शास्त्र और खगोलीय गणना का गहन अध्ययन।',
  },
  {
    title: 'गणित — ग्रहों की सटीक स्थिति',
    text: 'ग्रह-गणना, भाव-विभाजन और दशा-क्रम को गणितीय दृष्टि से समझने की साधना।',
  },
  {
    title: 'शास्त्र-शोध — संस्कृत एवं ज्योतिष',
    text: 'संस्कृत शास्त्रों, पंचांग-गणना और ज्योतिष-सिद्धांतों का निरंतर अध्ययन एवं शोध।',
  },
  {
    title: 'नवसंगणक — संस्था की स्थापना',
    text: '16 अक्टूबर 2026 को नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि. की स्थापना — संस्थापक एवं निदेशक के रूप में।',
  },
] as const;

const PILLARS = [
  {
    icon: Orbit,
    title: 'खगोलीय गणित',
    text: 'ग्रहों की वास्तविक स्थिति, गति और पंचांग-गणना — ज्योतिषीय विश्लेषण की गणितीय नींव।',
  },
  {
    icon: Star,
    title: 'वैदिक ज्योतिष',
    text: 'शास्त्रीय सिद्धांतों के आधार पर कुंडली, दशा, गोचर और योगों की व्याख्या।',
  },
  {
    icon: Landmark,
    title: 'आध्यात्मिक सेवा',
    text: 'यज्ञ आश्रम और माँ काली मंदिर से जुड़ी पूजा, यज्ञ एवं आध्यात्मिक मार्गदर्शन की परंपरा।',
  },
] as const;

export default function AboutPage() {
  return (
    <>
      <SEO
        title="परिचय | आचार्य पंडित धीरेन्द्र त्रिपाठी"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी का परिचय — वैदिक ज्योतिषाचार्य, खगोलीय गणितज्ञ, यज्ञ आश्रम से जुड़ाव तथा नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि. के संस्थापक एवं निदेशक।"
        canonicalPath="/about"
        jsonLd={personSchema}
      />

      <main>
        <PageHero
          eyebrow="परिचय"
          title={
            <>
              आचार्य पंडित
              <br />
              <span className="text-maroon">धीरेन्द्र त्रिपाठी</span>
            </>
          }
          description="वैदिक ज्योतिषाचार्य एवं खगोलीय गणितज्ञ — जिनका कार्य ग्रहों की गणितीय सटीकता और वैदिक परंपरा की आध्यात्मिक दृष्टि के बीच सेतु बनाना है।"
        >
          <Link to="/booking" className="btn-primary">
            परामर्श बुक करें
            <ArrowRight size={16} />
          </Link>
          <a href={`tel:${SITE.phoneRaw}`} className="btn-outline">
            {SITE.phone}
          </a>
        </PageHero>

        <section className="py-20 sm:py-28">
          <div className="container-page grid items-start gap-14 lg:grid-cols-[0.85fr_1.15fr]">
            <Reveal className="relative">
              <div className="relative overflow-hidden rounded-[2rem] border border-ink/10 bg-cream p-8">
                <div className="pointer-events-none absolute inset-0 pattern-dots opacity-30" />
                <div className="relative flex flex-col items-center text-center">
                  <div className="relative flex h-48 w-48 items-center justify-center">
                    <OrbitMark className="absolute inset-0 h-full w-full text-gold/40 slow-spin" />
                    <div className="flex h-32 w-32 items-center justify-center rounded-full border border-gold/40 bg-ivory">
                      <span className="font-deva text-6xl text-maroon">आ</span>
                    </div>
                  </div>
                  <p className="mt-6 font-deva text-2xl text-ink">{SITE.name}</p>
                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-saffron">
                    {SITE.roleEn}
                  </p>
                  <div className="mt-6 w-full space-y-3 border-t border-ink/10 pt-5 text-left text-sm">
                    {[
                      ['आश्रम', 'यज्ञ आश्रम, ब्यावरा (म.प्र.)'],
                      ['संस्था', SITE.company.nameHi],
                      ['भूमिका', SITE.company.role],
                      ['भाषाएँ', 'हिंदी · अंग्रेज़ी · संस्कृत'],
                    ].map(([label, value]) => (
                      <div key={label} className="flex items-start justify-between gap-3">
                        <span className="text-ink-soft/70">{label}</span>
                        <span className="text-right font-medium text-ink">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {STATS.slice(0, 2).map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-ink/10 bg-surface/60 p-4 text-center">
                    <p className="font-serif text-2xl font-semibold text-maroon">{stat.value}</p>
                    <p className="mt-1 text-[10px] leading-snug text-ink-soft">{stat.label}</p>
                  </div>
                ))}
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <SectionHeading
                eyebrow="जीवन एवं दृष्टि"
                title={
                  <>
                    श्रद्धा और विवेक का
                    <br />
                    <span className="text-maroon">संतुलित मार्ग</span>
                  </>
                }
              />
              <div className="mt-7 space-y-5 prose-hi">
                <p>
                  आचार्य पंडित धीरेन्द्र त्रिपाठी मध्य प्रदेश के राजगढ़ जिले, ब्यावरा से जुड़े एक
                  वैदिक ज्योतिषाचार्य और खगोलीय गणितज्ञ हैं। उनका मूल कार्य-क्षेत्र ज्योतिष को
                  केवल भविष्यवाणी तक सीमित न रखकर ग्रहों की वास्तविक स्थिति, पंचांग-गणना और
                  शास्त्रीय व्याख्या के संगम के रूप में स्थापित करना है।
                </p>
                <p>
                  वे माँ काली मंदिर और यज्ञ आश्रम से जुड़े हैं, जहाँ वैदिक परंपरा, यज्ञ तथा
                  आध्यात्मिक मार्गदर्शन की सेवा की जाती है। उनका मानना है कि ज्योतिष में
                  श्रद्धा और गणित — दोनों आवश्यक हैं। गणना से ग्रहों की स्थिति स्पष्ट होती है,
                  और शास्त्र से उसका अर्थ।
                </p>
                <p>
                  ज्योतिष के साथ-साथ वे संस्कृत शास्त्रों और भारतीय ज्ञान-परंपरा के
                  अध्ययन-शोध से भी जुड़े हैं। उनका कार्य शास्त्रीय सिद्धांतों को
                  गणितीय सटीकता के साथ आधुनिक परिवेश में समझने और आगे बढ़ाने का है।
                </p>
                <p>
                  आज वे नवसंगणक मल्टीवेंचर्स (OPC) प्रा. लि. के संस्थापक एवं निदेशक हैं तथा
                  ज्योतिष, खगोलीय गणना और भारतीय ज्ञान-परंपरा के क्षेत्र में शोध एवं सेवा
                  कार्य कर रहे हैं।
                </p>
              </div>

              <blockquote className="mt-8 rounded-2xl border-l-4 border-gold bg-cream/70 p-6 font-serif text-xl italic leading-relaxed text-ink/85">
                “ज्योतिष भाग्य का बंधन नहीं, दिशा का दीप है। सही गणना और सही दृष्टि से मनुष्य
                अपने कर्म का चयन अधिक स्पष्टता से कर सकता है।”
              </blockquote>
            </Reveal>
          </div>
        </section>

        <section className="border-y border-ink/10 bg-cream/50 py-20 sm:py-28">
          <div className="container-page">
            <SectionHeading
              align="center"
              eyebrow="कार्य-क्षेत्र"
              title={
                <>
                  तीन आयाम, एक <span className="text-maroon">साधना</span>
                </>
              }
              description="गणित, ज्योतिष और आध्यात्मिक परंपरा — तीनों एक-दूसरे के पूरक हैं।"
            />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {PILLARS.map((pillar, index) => {
                const Icon = pillar.icon;
                return (
                  <Reveal key={pillar.title} delay={index * 0.07}>
                    <div className="h-full rounded-[1.75rem] border border-ink/10 bg-surface/70 p-7">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cream text-maroon">
                        <Icon size={22} />
                      </span>
                      <h3 className="mt-6 text-2xl text-ink">{pillar.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-ink-soft">{pillar.text}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal>
              <SectionHeading
                eyebrow="यात्रा"
                title={
                  <>
                    एक साधक की
                    <br />
                    <span className="text-maroon">यात्रा</span>
                  </>
                }
                description="परंपरा से गणित, गणित से शोध और शोध से संस्था तक।"
              />
            </Reveal>

            <div className="relative border-l border-ink/15 pl-8">
              {JOURNEY.map((item, index) => (
                <Reveal key={item.title} delay={index * 0.05}>
                  <div className="relative pb-9 last:pb-0">
                    <span className="absolute -left-[2.35rem] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-gold bg-ivory">
                      <span className="h-1.5 w-1.5 rounded-full bg-maroon" />
                    </span>
                    <h3 className="text-xl text-ink">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{item.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="relative overflow-hidden bg-maroon py-20 text-ivory sm:py-24">
          <div className="pointer-events-none absolute inset-0 pattern-dots opacity-10" />
          <div className="container-page relative grid gap-10 lg:grid-cols-[1fr_0.9fr] lg:items-center">
            <Reveal>
              <p className="eyebrow text-gold-light">संस्था</p>
              <h2 className="display mt-4 text-4xl sm:text-5xl">
                नवसंगणक मल्टीवेंचर्स
                <span className="block text-2xl font-normal italic text-ivory/60 sm:text-3xl">
                  (OPC) प्राइवेट लिमिटेड
                </span>
              </h2>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-ivory/70">
                यह संस्था भारतीय ज्ञान-परंपरा, ज्योतिष-शोध, शैक्षणिक एवं आध्यात्मिक
                सेवाओं के क्षेत्र में कार्यरत है। आचार्य जी इसके संस्थापक एवं निदेशक हैं।
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href={SITE.company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn bg-ivory text-maroon hover:bg-gold-light"
                >
                  <Building2 size={16} />
                  कंपनी वेबसाइट
                </a>
                <a
                  href={`mailto:${SITE.company.email}`}
                  className="btn border border-ivory/25 text-ivory hover:bg-ivory/10"
                >
                  {SITE.company.email}
                </a>
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="rounded-[1.75rem] border border-ivory/15 bg-ivory/5 p-6 backdrop-blur-sm">
                <div className="flex items-center gap-3 border-b border-ivory/15 pb-5">
                  <Emblem className="h-10 w-10 text-gold-light" />
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.22em] text-ivory/50">वैधानिक विवरण</p>
                    <p className="mt-0.5 text-sm font-semibold text-ivory">{SITE.company.legalName}</p>
                  </div>
                </div>
                <dl className="mt-5 space-y-3.5 text-sm">
                  {[
                    ['सीआईएन', SITE.company.cin],
                    ['स्थापना', SITE.company.incorporated],
                    ['डीपीआईआईटी', SITE.company.dpiit],
                    ['पंजीकृत कार्यालय', SITE.company.address],
                    ['आधिकारिक हेल्पलाइन', SITE.company.phone],
                    ['निदेशक', 'धीरेन्द्र त्रिपाठी'],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[7rem_1fr] gap-3">
                      <dt className="text-ivory/50">{label}</dt>
                      <dd className="text-ivory/85">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 flex items-start gap-2 border-t border-ivory/15 pt-4 text-[11px] leading-relaxed text-ivory/50">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-gold-light" />
                  भारत सरकार के कॉर्पोरेट कार्य मंत्रालय (MCA) के अंतर्गत पंजीकृत।
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="py-20 sm:py-24">
          <div className="container-page">
            <div className="grid gap-8 rounded-[2rem] border border-ink/10 bg-cream/60 p-8 sm:p-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="eyebrow">मूल्य</p>
                <h2 className="display mt-3 text-3xl text-ink sm:text-4xl">
                  स्पष्टता, गोपनीयता और <span className="text-maroon">सम्मान</span>
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">
                  हर परामर्श में आपकी बात ध्यान से सुनी जाती है। कोई भय नहीं, कोई दबाव नहीं —
                  केवल शास्त्र, गणना और आपके प्रश्नों के प्रति ईमानदारी।
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  'पूर्ण गोपनीयता',
                  'सरल भाषा',
                  'शास्त्र-सम्मत विधि',
                  'व्यावहारिक उपाय',
                ].map((value) => (
                  <div key={value} className="flex items-center gap-2.5 rounded-xl border border-ink/10 bg-surface/70 px-4 py-3 text-sm font-medium text-ink">
                    <Sparkles size={15} className="text-gold" />
                    {value}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
              <p className="flex items-center gap-2 text-sm text-ink-soft">
                <Compass size={16} className="text-gold" />
                अगला कदम — अपने प्रश्नों के साथ परामर्श बुक करें।
              </p>
              <Link to="/booking" className="btn-primary">
                परामर्श बुक करें
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
