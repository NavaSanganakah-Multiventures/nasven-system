import React from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Clock, Mail, MessageCircle, Phone, ShieldCheck, Video } from 'lucide-react';
import SEO from '../components/SEO';
import { PageHero, Reveal } from '../components/ui';
import { bookingMessage, mailtoUrl, openWhatsApp } from '../lib/contact';
import { DISCLAIMER, SERVICES, SITE } from '../data/site';

interface FormState {
  name: string;
  phone: string;
  email: string;
  service: string;
  date: string;
  time: string;
  birth: string;
  message: string;
}

const initialForm: FormState = {
  name: '',
  phone: '',
  email: '',
  service: SERVICES[0].title,
  date: '',
  time: '',
  birth: '',
  message: '',
};

export default function BookingPage() {
  const [form, setForm] = React.useState<FormState>(initialForm);
  const [errors, setErrors] = React.useState<Partial<Record<keyof FormState, string>>>({});
  const [sent, setSent] = React.useState(false);

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) next.name = 'कृपया अपना नाम लिखें।';
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) next.phone = 'कृपया सही मोबाइल नंबर लिखें।';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = 'कृपया सही ईमेल पता लिखें।';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    openWhatsApp(bookingMessage(form));
    setSent(true);
  };

  const today = new Date().toISOString().split('T')[0];

  return (
    <>
      <SEO
        title="परामर्श बुक करें | आचार्य पंडित धीरेन्द्र त्रिपाठी"
        description="आचार्य पंडित धीरेन्द्र त्रिपाठी के साथ वैदिक ज्योतिष, कुंडली विश्लेषण, मुहूर्त या वास्तु परामर्श के लिए अपॉइंटमेंट बुक करें। ऑनलाइन एवं ऑफलाइन परामर्श उपलब्ध।"
        canonicalPath="/booking"
      />

      <main>
        <PageHero
          eyebrow="परामर्श"
          title={
            <>
              अपना समय चुनें,
              <br />
              <span className="text-maroon">संवाद शुरू करें</span>
            </>
          }
          description="नीचे फॉर्म भरें — विवरण WhatsApp पर पहुँचेगा और आचार्य जी की टीम उपलब्ध समय एवं शुल्क की पुष्टि करेगी।"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-ivory/70 px-4 py-2 text-xs font-medium text-ink-soft">
            <Clock size={14} className="text-gold" />
            {SITE.hours}
          </span>
        </PageHero>

        <section className="py-16 sm:py-20">
          <div className="container-page grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
            <Reveal>
              {sent ? (
                <div className="rounded-[2rem] border border-forest/20 bg-white/75 p-8 text-center sm:p-12">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest/10 text-forest">
                    <CheckCircle2 size={32} />
                  </span>
                  <h2 className="display mt-6 text-3xl text-ink">WhatsApp खुल गया है</h2>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
                    आपका विवरण संदेश में तैयार है। कृपया WhatsApp पर <strong>भेजें</strong> दबाएँ।
                    यदि विंडो नहीं खुली हो तो नीचे दिए बटन से दोबारा प्रयास करें।
                  </p>
                  <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => openWhatsApp(bookingMessage(form))}
                      className="btn-primary"
                    >
                      <MessageCircle size={16} />
                      WhatsApp फिर खोलें
                    </button>
                    <button type="button" onClick={() => setSent(false)} className="btn-outline">
                      विवरण बदलें
                    </button>
                  </div>
                  <p className="mt-6 text-xs text-ink-soft/70">
                    वैकल्पिक: <a className="underline" href={`tel:${SITE.phoneRaw}`}>{SITE.phone}</a> ·{' '}
                    <a className="underline" href={`mailto:${SITE.email}`}>{SITE.email}</a>
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="rounded-[2rem] border border-ink/10 bg-white/70 p-6 sm:p-9">
                  <div className="mb-7 flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-3xl text-ink">अपॉइंटमेंट विवरण</h2>
                      <p className="mt-1 text-sm text-ink-soft">* चिह्नित जानकारी आवश्यक है।</p>
                    </div>
                    <CalendarDays size={28} className="shrink-0 text-gold" />
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="आपका नाम *" error={errors.name}>
                      <input
                        value={form.name}
                        onChange={(event) => update('name', event.target.value)}
                        placeholder="पूरा नाम"
                        autoComplete="name"
                        className={inputClass(errors.name)}
                      />
                    </Field>

                    <Field label="मोबाइल / WhatsApp *" error={errors.phone}>
                      <input
                        value={form.phone}
                        onChange={(event) => update('phone', event.target.value)}
                        placeholder="+91 XXXXX XXXXX"
                        inputMode="tel"
                        autoComplete="tel"
                        className={inputClass(errors.phone)}
                      />
                    </Field>

                    <Field label="ईमेल (वैकल्पिक)" error={errors.email}>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(event) => update('email', event.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className={inputClass(errors.email)}
                      />
                    </Field>

                    <Field label="सेवा चुनें">
                      <select
                        value={form.service}
                        onChange={(event) => update('service', event.target.value)}
                        className={inputClass()}
                      >
                        {SERVICES.map((service) => (
                          <option key={service.slug} value={service.title}>
                            {service.title}
                          </option>
                        ))}
                        <option value="अन्य / समझ नहीं आ रहा">अन्य / समझ नहीं आ रहा</option>
                      </select>
                    </Field>

                    <Field label="पसंदीदा तिथि">
                      <input
                        type="date"
                        min={today}
                        value={form.date}
                        onChange={(event) => update('date', event.target.value)}
                        className={inputClass()}
                      />
                    </Field>

                    <Field label="पसंदीदा समय">
                      <input
                        type="time"
                        value={form.time}
                        onChange={(event) => update('time', event.target.value)}
                        className={inputClass()}
                      />
                    </Field>
                  </div>

                  <div className="mt-5">
                    <Field label="जन्म विवरण (तिथि, समय, स्थान)">
                      <input
                        value={form.birth}
                        onChange={(event) => update('birth', event.target.value)}
                        placeholder="उदा. 12 मार्च 1995, प्रातः 6:40, ब्यावरा (म.प्र.)"
                        className={inputClass()}
                      />
                    </Field>
                  </div>

                  <div className="mt-5">
                    <Field label="आपका प्रश्न या संदेश">
                      <textarea
                        rows={4}
                        value={form.message}
                        onChange={(event) => update('message', event.target.value)}
                        placeholder="अपने प्रश्न संक्षेप में लिखें..."
                        className={`${inputClass()} resize-none`}
                      />
                    </Field>
                  </div>

                  <button type="submit" className="btn-primary mt-7 w-full py-4">
                    <MessageCircle size={17} />
                    WhatsApp पर बुकिंग भेजें
                  </button>

                  <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ink-soft/75">
                    <ShieldCheck size={14} className="mt-0.5 shrink-0 text-forest" />
                    आपकी जानकारी केवल परामर्श-संबंधी संवाद के लिए उपयोग होगी और गोपनीय रहेगी।
                  </p>
                </form>
              )}
            </Reveal>

            <div className="space-y-5">
              <Reveal delay={0.08}>
                <div className="rounded-[1.75rem] border border-ink/10 bg-maroon p-6 text-ivory">
                  <h3 className="text-2xl text-ivory">परामर्श के माध्यम</h3>
                  <div className="mt-5 space-y-4 text-sm">
                    <p className="flex items-start gap-3">
                      <Video size={17} className="mt-0.5 shrink-0 text-gold-light" />
                      <span>
                        <strong className="block text-ivory">वीडियो कॉल</strong>
                        <span className="text-ivory/60">WhatsApp Video कॉल</span>
                      </span>
                    </p>
                    <p className="flex items-start gap-3">
                      <Phone size={17} className="mt-0.5 shrink-0 text-gold-light" />
                      <span>
                        <strong className="block text-ivory">फोन परामर्श</strong>
                        <span className="text-ivory/60">निर्धारित समय पर कॉल</span>
                      </span>
                    </p>
                    <p className="flex items-start gap-3">
                      <CalendarDays size={17} className="mt-0.5 shrink-0 text-gold-light" />
                      <span>
                        <strong className="block text-ivory">व्यक्तिगत भेंट</strong>
                        <span className="text-ivory/60">यज्ञ आश्रम, ब्यावरा (म.प्र.)</span>
                      </span>
                    </p>
                  </div>
                  <div className="mt-6 border-t border-ivory/15 pt-5 text-xs leading-relaxed text-ivory/60">
                    समय भारतीय मानक समय (IST) के अनुसार है। बुकिंग की पुष्टि WhatsApp पर की जाएगी।
                  </div>
                </div>
              </Reveal>

              <Reveal delay={0.14}>
                <div className="rounded-[1.75rem] border border-ink/10 bg-white/70 p-6">
                  <h3 className="text-2xl text-ink">सीधा संपर्क</h3>
                  <div className="mt-4 space-y-3 text-sm">
                    <a href={`tel:${SITE.phoneRaw}`} className="flex items-center gap-3 text-ink-soft transition-colors hover:text-maroon">
                      <Phone size={16} className="text-gold" />
                      {SITE.phone}
                    </a>
                    <a href={`mailto:${SITE.email}`} className="flex items-center gap-3 text-ink-soft transition-colors hover:text-maroon">
                      <Mail size={16} className="text-gold" />
                      {SITE.email}
                    </a>
                    <p className="flex items-start gap-3 text-ink-soft">
                      <Clock size={16} className="mt-0.5 shrink-0 text-gold" />
                      {SITE.hours}
                    </p>
                  </div>
                  <a
                    href={mailtoUrl('परामर्श हेतु पूछताछ', 'नमस्ते, मैं परामर्श के बारे में जानकारी चाहता/चाहती हूँ।')}
                    className="btn-outline mt-5 w-full"
                  >
                    ईमेल भेजें
                    <ArrowRight size={15} />
                  </a>
                </div>
              </Reveal>

              <Reveal delay={0.2}>
                <div className="rounded-[1.75rem] border border-gold/25 bg-cream/70 p-6">
                  <h3 className="text-xl text-ink">बुकिंग से पहले</h3>
                  <ul className="mt-4 space-y-2.5 text-sm text-ink-soft">
                    {['जन्म तिथि, समय व स्थान तैयार रखें', 'अपने मुख्य प्रश्न लिख लें', 'शांत स्थान पर बैठें', 'शुल्क की पुष्टि पहले कर लें'].map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-forest" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 border-t border-ink/10 pt-4 text-[11px] leading-relaxed text-ink-soft/75">
                    {DISCLAIMER}
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-ink-soft">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-[11px] font-medium text-red-700">{error}</span> : null}
    </label>
  );
}

function inputClass(error?: string) {
  return `w-full rounded-xl border bg-ivory/70 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/45 focus:border-maroon/50 focus:bg-white ${
    error ? 'border-red-400' : 'border-ink/15'
  }`;
}
