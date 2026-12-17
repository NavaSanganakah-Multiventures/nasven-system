import React from 'react';
import { CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import SEO from '../components/SEO';
import { PageHero, Reveal } from '../components/ui';
import { mailtoUrl, openWhatsApp } from '../lib/contact';
import { SITE } from '../data/site';

export default function ContactPage() {
  const [form, setForm] = React.useState({ name: '', email: '', message: '' });
  const [status, setStatus] = React.useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.message.trim()) {
      setStatus('कृपया नाम और संदेश अवश्य लिखें।');
      return;
    }
    const text = [
      'नमस्ते आचार्य जी,',
      '',
      `नाम: ${form.name}`,
      form.email ? `ईमेल: ${form.email}` : '',
      '',
      form.message,
    ]
      .filter(Boolean)
      .join('\n');
    openWhatsApp(text);
    setStatus('WhatsApp विंडो खुल गई है — कृपया संदेश भेजें।');
  };

  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    'Yagya Ashram, Gindorhaat, Biaora, Rajgarh, Madhya Pradesh 465677'
  )}`;

  return (
    <>
      <SEO
        title="संपर्क | आचार्य पंडित धीरेन्द्र त्रिपाठी"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी से संपर्क करें — फोन, WhatsApp, ईमेल या यज्ञ आश्रम, ब्यावरा (म.प्र.) में व्यक्तिगत भेंट।"
        canonicalPath="/contact"
      />

      <main>
        <PageHero
          eyebrow="संपर्क"
          title={
            <>
              बातचीत का
              <br />
              <span className="text-maroon">पहला कदम</span>
            </>
          }
          description="प्रश्न, परामर्श या सहयोग — आप नीचे दिए किसी भी माध्यम से आचार्य जी से जुड़ सकते हैं।"
        >
          <button
            type="button"
            onClick={() => openWhatsApp('नमस्ते आचार्य जी, मैं आपसे संपर्क करना चाहता/चाहती हूँ।')}
            className="btn-primary"
          >
            <MessageCircle size={16} />
            WhatsApp पर संपर्क
          </button>
          <a href={`tel:${SITE.phoneRaw}`} className="btn-outline">
            <Phone size={16} />
            {SITE.phone}
          </a>
        </PageHero>

        <section className="py-16 sm:py-20">
          <div className="container-page grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="space-y-4">
              {[
                {
                  icon: Phone,
                  label: 'फोन',
                  value: SITE.phone,
                  href: `tel:${SITE.phoneRaw}`,
                  note: 'सोमवार – रविवार, 9:00 – 18:00',
                },
                {
                  icon: MessageCircle,
                  label: 'WhatsApp',
                  value: SITE.phone,
                  href: `https://wa.me/${SITE.whatsapp}`,
                  note: 'संदेश के माध्यम से त्वरित संपर्क',
                },
                {
                  icon: Mail,
                  label: 'ईमेल',
                  value: SITE.email,
                  href: `mailto:${SITE.email}`,
                  note: 'विस्तृत जानकारी के लिए',
                },
                {
                  icon: MapPin,
                  label: 'कार्यालय',
                  value: `${SITE.address.line1}, ${SITE.address.line2}`,
                  href: mapUrl,
                  note: 'भेंट से पहले अपॉइंटमेंट लें',
                },
              ].map((item, index) => {
                const Icon = item.icon;
                return (
                  <Reveal key={item.label} delay={index * 0.05}>
                    <a
                      href={item.href}
                      target={item.href.startsWith('http') ? '_blank' : undefined}
                      rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="group flex items-start gap-4 rounded-[1.5rem] border border-ink/10 bg-surface/70 p-5 transition-all hover:-translate-y-0.5 hover:border-maroon/25"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream text-maroon">
                        <Icon size={20} />
                      </span>
                      <span>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-soft/70">
                          {item.label}
                        </span>
                        <span className="mt-1 block text-sm font-semibold text-ink group-hover:text-maroon">
                          {item.value}
                        </span>
                        <span className="mt-1 block text-xs text-ink-soft/75">{item.note}</span>
                      </span>
                    </a>
                  </Reveal>
                );
              })}

              <Reveal delay={0.22}>
                <div className="rounded-[1.5rem] border border-gold/25 bg-cream/70 p-5">
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Clock size={16} className="text-gold" />
                    {SITE.hours}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                    ऑफलाइन भेंट के लिए कृपया पहले समय निर्धारित करें, ताकि आपको उचित समय और
                    ध्यान मिल सके।
                  </p>
                </div>
              </Reveal>
            </div>

            <Reveal delay={0.1}>
              <form onSubmit={handleSubmit} className="rounded-[2rem] border border-ink/10 bg-surface/75 p-6 sm:p-9">
                <h2 className="text-3xl text-ink">संदेश लिखें</h2>
                <p className="mt-1 text-sm text-ink-soft">
                  फॉर्म भरने पर आपका संदेश WhatsApp पर तैयार हो जाएगा।
                </p>

                <div className="mt-6 space-y-5">
                  <label className="block">
                    <span className="mb-2 block text-xs font-semibold text-ink-soft">आपका नाम *</span>
                    <input
                      value={form.name}
                      onChange={(event) => {
                        setForm({ ...form, name: event.target.value });
                        setStatus('');
                      }}
                      placeholder="पूरा नाम"
                      autoComplete="name"
                      className="w-full rounded-xl border border-ink/15 bg-ivory/70 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/45 focus:border-maroon/50 focus:bg-surface"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-xs font-semibold text-ink-soft">ईमेल (वैकल्पिक)</span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(event) => setForm({ ...form, email: event.target.value })}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full rounded-xl border border-ink/15 bg-ivory/70 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/45 focus:border-maroon/50 focus:bg-surface"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-xs font-semibold text-ink-soft">आपका संदेश *</span>
                    <textarea
                      rows={5}
                      value={form.message}
                      onChange={(event) => {
                        setForm({ ...form, message: event.target.value });
                        setStatus('');
                      }}
                      placeholder="अपना प्रश्न या संदेश यहाँ लिखें..."
                      className="w-full resize-none rounded-xl border border-ink/15 bg-ivory/70 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/45 focus:border-maroon/50 focus:bg-surface"
                    />
                  </label>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button type="submit" className="btn-primary flex-1 py-3.5">
                    <Send size={16} />
                    WhatsApp पर भेजें
                  </button>
                  <a
                    href={mailtoUrl('संपर्क फॉर्म से संदेश', `${form.name}\n${form.email}\n\n${form.message}`)}
                    className="btn-outline flex-1 py-3.5"
                  >
                    <Mail size={16} />
                    ईमेल से भेजें
                  </a>
                </div>

                {status ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-forest/10 px-4 py-3 text-xs font-medium text-forest">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                    {status}
                  </p>
                ) : null}

                <p className="mt-5 flex items-start gap-2 border-t border-ink/10 pt-4 text-[11px] leading-relaxed text-ink-soft/70">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-forest" />
                  आपकी जानकारी गोपनीय रखी जाती है और केवल संवाद के लिए उपयोग होती है।
                </p>
              </form>
            </Reveal>
          </div>
        </section>

        <section className="pb-16 sm:pb-20">
          <div className="container-page">
            <div className="grid gap-6 rounded-[2rem] border border-ink/10 bg-cream/60 p-7 sm:p-9 lg:grid-cols-[1fr_1fr]">
              <div>
                <p className="eyebrow">संस्थागत संपर्क</p>
                <h2 className="display mt-3 text-3xl text-ink">{SITE.company.nameHi}</h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  {SITE.company.legalName}
                </p>
                <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-ink-soft">
                  <p>सीआईएन: {SITE.company.cin}</p>
                  <p>स्थापना: {SITE.company.incorporated}</p>
                  <p>{SITE.company.address}</p>
                </div>
              </div>
              <div className="flex flex-col justify-center gap-3 rounded-2xl border border-gold/25 bg-ivory/80 p-5">
                <a href={`mailto:${SITE.company.email}`} className="flex items-center gap-3 text-sm text-ink-soft hover:text-maroon">
                  <Mail size={16} className="text-gold" />
                  {SITE.company.email}
                </a>
                <a href={`tel:${SITE.company.phoneRaw}`} className="flex items-center gap-3 text-sm text-ink-soft hover:text-maroon">
                  <Phone size={16} className="text-gold" />
                  {SITE.company.phone}
                </a>
                <a
                  href={SITE.company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-sm text-ink-soft hover:text-maroon"
                >
                  <MapPin size={16} className="text-gold" />
                  {SITE.company.website.replace('https://', '')}
                </a>
                <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-outline mt-2">
                  <MapPin size={15} />
                  मानचित्र पर देखें
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
