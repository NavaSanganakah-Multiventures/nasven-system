import React from 'react';
import { ArrowRight, CalendarDays, CheckCircle2, Clock, Mail, MessageCircle, Phone, ShieldCheck, Video } from 'lucide-react';
import SEO from '../components/SEO';
import { PageHero, Reveal } from '../components/ui';
import { bookingMessage, mailtoUrl, openWhatsApp } from '../lib/contact';
import {
  CENTRAL_SLOTS,
  createConsultationBooking,
  fetchConsultationServices,
  fetchSlotAvailability,
  type AppointmentRecord,
  type ConsultationMode,
  type ConsultationService,
  type SlotAvailability,
} from '../lib/consultations';
import { DISCLAIMER, SITE } from '../data/site';

interface FormState {
  name: string;
  phone: string;
  email: string;
  serviceSlug: string;
  mode: ConsultationMode;
  date: string;
  slot: string;
  birthDate: string;
  birthTime: string;
  birthPlace: string;
  message: string;
}

const MODE_LABELS: Record<ConsultationMode, string> = {
  video: 'वीडियो कॉल',
  call: 'फ़ोन कॉल',
  in_person: 'प्रत्यक्ष भेंट (यज्ञ आश्रम)',
};

function tomorrowIso(): string {
  return new Date(Date.now() + 864e5).toISOString().split('T')[0];
}

const initialForm: FormState = {
  name: '',
  phone: '',
  email: '',
  serviceSlug: '',
  mode: 'call',
  date: tomorrowIso(),
  slot: '',
  birthDate: '',
  birthTime: '',
  birthPlace: '',
  message: '',
};

export default function BookingPage() {
  const [form, setForm] = React.useState<FormState>(initialForm);
  const [errors, setErrors] = React.useState<Partial<Record<keyof FormState, string>>>({});
  const [services, setServices] = React.useState<ConsultationService[]>([]);
  const [servicesError, setServicesError] = React.useState('');
  const [slots, setSlots] = React.useState<SlotAvailability[]>([]);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState('');
  const [booked, setBooked] = React.useState<AppointmentRecord | null>(null);

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };

  const loadAvailability = React.useCallback(async (dateStr: string) => {
    const res = await fetchSlotAvailability(dateStr);
    if (res.success && res.data?.slots?.length) {
      const fetched = res.data.slots;
      setSlots(fetched);
      setForm((current) => {
        const keep = fetched.some((s) => s.slot === current.slot && s.available);
        const first = fetched.find((s) => s.available);
        return keep || !first ? current : { ...current, slot: first.slot };
      });
    } else {
      // Optimistic fallback: the API still rejects a confirmed-slot clash.
      setSlots(CENTRAL_SLOTS.map((slot) => ({ slot, available: true })));
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchConsultationServices().then((res) => {
      if (!active) return;
      if (res.success && res.data?.services?.length) {
        const list = res.data.services;
        setServices(list);
        setForm((current) =>
          current.serviceSlug
            ? current
            : {
                ...current,
                serviceSlug: list[0].slug,
                mode: list[0].supported_modes[0] || 'call',
              }
        );
      } else {
        setServicesError('सेवाओं की सूची लोड नहीं हो सकी। आप सीधे WhatsApp से बुकिंग भेज सकते हैं।');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (form.date) void loadAvailability(form.date);
  }, [form.date, loadAvailability]);

  const activeService = services.find((s) => s.slug === form.serviceSlug) || null;
  const availableModes = activeService?.supported_modes?.length ? activeService.supported_modes : (['call'] as ConsultationMode[]);

  const selectService = (slug: string) => {
    const svc = services.find((s) => s.slug === slug);
    setForm((current) => ({
      ...current,
      serviceSlug: slug,
      mode: svc && !svc.supported_modes.includes(current.mode) ? svc.supported_modes[0] || 'call' : current.mode,
    }));
    setErrors((current) => ({ ...current, serviceSlug: '' }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (form.name.trim().length < 2) next.name = 'कृपया अपना नाम लिखें।';
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) next.phone = 'कृपया सही मोबाइल नंबर लिखें।';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      next.email = 'कृपया सही ईमेल पता लिखें।';
    }
    if (!form.date) next.date = 'कृपया पसंदीदा तिथि चुनें।';
    if (!form.slot) next.slot = 'कृपया पसंदीदा समय चुनें।';
    if (!form.serviceSlug) next.serviceSlug = 'कृपया सेवा चुनें।';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const whatsappText = (token?: string) =>
    bookingMessage({
      name: form.name,
      phone: form.phone,
      email: form.email || undefined,
      service: activeService?.title,
      date: form.date,
      time: form.slot,
      birth: [form.birthDate, form.birthTime, form.birthPlace].filter(Boolean).join(', ') || undefined,
      message: form.message || undefined,
      token,
    });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError('');
    const res = await createConsultationBooking({
      serviceSlug: form.serviceSlug,
      clientName: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || undefined,
      birthDate: form.birthDate || undefined,
      birthTime: form.birthTime || undefined,
      birthPlace: form.birthPlace.trim() || undefined,
      topic: activeService?.title || 'परामर्श',
      consultationMode: form.mode,
      preferredDate: form.date,
      preferredSlot: form.slot,
      notes: form.message.trim() || undefined,
    });
    setSubmitting(false);
    if (res.success && res.data?.appointment) {
      setBooked(res.data.appointment);
    } else {
      setSubmitError(res.error?.message || 'बुकिंग दर्ज नहीं हो सकी। कृपया पुनः प्रयास करें या WhatsApp से संपर्क करें।');
    }
  };

  const resetBooking = () => {
    setBooked(null);
    setSubmitError('');
    setForm((current) => ({ ...initialForm, name: current.name, phone: current.phone, email: current.email, serviceSlug: current.serviceSlug, mode: current.mode }));
    void loadAvailability(form.date);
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
          description="नीचे फॉर्म भरें — आपकी बुकिंग सीधे दर्ज हो जाएगी और आचार्य जी की टीम उपलब्ध समय एवं शुल्क की पुष्टि करेगी।"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-ink/15 bg-ivory/70 px-4 py-2 text-xs font-medium text-ink-soft">
            <Clock size={14} className="text-gold" />
            {SITE.hours}
          </span>
        </PageHero>

        <section className="py-16 sm:py-20">
          <div className="container-page grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
            <Reveal>
              {booked ? (
                <div className="rounded-[2rem] border border-forest/20 bg-surface/75 p-8 text-center sm:p-12">
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest/10 text-forest">
                    <CheckCircle2 size={32} />
                  </span>
                  <h2 className="display mt-6 text-3xl text-ink">अपॉइंटमेंट दर्ज हो गया</h2>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
                    आपकी बुकिंग प्राप्त हो गई है। आचार्य जी की टीम समय एवं शुल्क की पुष्टि करेगी।
                    अपना बुकिंग टोकन सुरक्षित रखें — इससे{' '}
                    <a className="underline" href="https://astrology.nasven.com/consult" target="_blank" rel="noreferrer">
                      astrology.nasven.com/consult
                    </a>{' '}
                    पर मोबाइल के अंतिम 4 अंकों के साथ स्थिति देख सकते हैं।
                  </p>
                  <p className="mx-auto mt-5 w-fit rounded-xl border border-gold/40 bg-cream/70 px-5 py-3 font-mono text-lg font-bold tracking-wider text-maroon">
                    {booked.token}
                  </p>
                  <p className="mt-3 text-xs text-ink-soft/75">
                    {booked.preferred_date} · {booked.preferred_slot} · स्थिति: लंबित (पुष्टि प्रतीक्षित)
                  </p>
                  <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => openWhatsApp(whatsappText(booked.token))}
                      className="btn-primary"
                    >
                      <MessageCircle size={16} />
                      WhatsApp पर भी विवरण भेजें
                    </button>
                    <button type="button" onClick={resetBooking} className="btn-outline">
                      नई बुकिंग करें
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="rounded-[2rem] border border-ink/10 bg-surface/70 p-6 sm:p-9">
                  <div className="mb-7 flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-3xl text-ink">अपॉइंटमेंट विवरण</h2>
                      <p className="mt-1 text-sm text-ink-soft">* चिह्नित जानकारी आवश्यक है।</p>
                    </div>
                    <CalendarDays size={28} className="shrink-0 text-gold" />
                  </div>

                  {servicesError && (
                    <p className="mb-5 rounded-lg border border-red-300/60 bg-red-50 px-3 py-2 text-xs text-red-800">
                      {servicesError}
                    </p>
                  )}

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

                    <Field label="सेवा चुनें *" error={errors.serviceSlug}>
                      <select
                        value={form.serviceSlug}
                        onChange={(event) => selectService(event.target.value)}
                        disabled={services.length === 0}
                        className={inputClass(errors.serviceSlug)}
                      >
                        {services.length === 0 && <option value="">सेवाएँ लोड हो रही हैं…</option>}
                        {services.map((service) => (
                          <option key={service.slug} value={service.slug}>
                            {service.title}
                            {service.fee_paise > 0 ? ` — ₹${Math.round(service.fee_paise / 100)}` : ' — निःशुल्क'}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="परामर्श का माध्यम">
                      <select
                        value={form.mode}
                        onChange={(event) => update('mode', event.target.value)}
                        className={inputClass()}
                      >
                        {availableModes.map((mode) => (
                          <option key={mode} value={mode}>
                            {MODE_LABELS[mode]}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field label="पसंदीदा तिथि *" error={errors.date}>
                      <input
                        type="date"
                        min={today}
                        value={form.date}
                        onChange={(event) => update('date', event.target.value)}
                        className={inputClass(errors.date)}
                      />
                    </Field>

                    <Field label="पसंदीदा समय *" error={errors.slot}>
                      <select
                        value={form.slot}
                        onChange={(event) => update('slot', event.target.value)}
                        className={inputClass(errors.slot)}
                      >
                        <option value="">समय चुनें</option>
                        {slots.map((s) => (
                          <option key={s.slot} value={s.slot} disabled={!s.available}>
                            {s.slot}{s.available ? '' : ' (भरा हुआ)'}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <div className="mt-5 grid gap-5 sm:grid-cols-3">
                    <Field label="जन्म तिथि">
                      <input
                        type="date"
                        value={form.birthDate}
                        onChange={(event) => update('birthDate', event.target.value)}
                        className={inputClass()}
                      />
                    </Field>
                    <Field label="जन्म समय">
                      <input
                        type="time"
                        value={form.birthTime}
                        onChange={(event) => update('birthTime', event.target.value)}
                        className={inputClass()}
                      />
                    </Field>
                    <Field label="जन्म स्थान">
                      <input
                        value={form.birthPlace}
                        onChange={(event) => update('birthPlace', event.target.value)}
                        placeholder="उदा. ब्यावरा (म.प्र.)"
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

                  {submitError && (
                    <p className="mt-4 rounded-lg border border-red-300/60 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
                      {submitError}
                    </p>
                  )}

                  <button type="submit" disabled={submitting || services.length === 0} className="btn-primary mt-7 w-full py-4 disabled:opacity-60">
                    <CalendarDays size={17} />
                    {submitting ? 'अपॉइंटमेंट दर्ज हो रहा है…' : 'अपॉइंटमेंट बुक करें'}
                  </button>

                  <div className="mt-4 flex items-start justify-between gap-3">
                    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-ink-soft/75">
                      <ShieldCheck size={14} className="mt-0.5 shrink-0 text-forest" />
                      आपकी जानकारी केवल परामर्श-संबंधी संवाद के लिए उपयोग होगी और गोपनीय रहेगी।
                    </p>
                    <button
                      type="button"
                      onClick={() => openWhatsApp(whatsappText())}
                      className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-maroon underline-offset-2 hover:underline"
                    >
                      <MessageCircle size={13} /> WhatsApp से बुकिंग भेजें
                    </button>
                  </div>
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
                    समय भारतीय मानक समय (IST) के अनुसार है। बुकिंग की पुष्टि कॉल या WhatsApp पर की जाएगी।
                  </div>
                </div>
              </Reveal>

              <Reveal delay={0.14}>
                <div className="rounded-[1.75rem] border border-ink/10 bg-surface/70 p-6">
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
  return `w-full rounded-xl border bg-ivory/70 px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-ink-soft/45 focus:border-maroon/50 focus:bg-surface ${
    error ? 'border-red-400' : 'border-ink/15'
  }`;
}
