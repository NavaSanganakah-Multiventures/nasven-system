'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, BadgeCheck, Clock, Languages, Phone, Video, User } from 'lucide-react';
import { fetchAstrologer, fetchAvailability, createBooking } from '@/lib/astrologers';
import type { AstrologerService, AstrologerReview, Astrologer, SlotAvailability } from '@/lib/types';

function formatInr(paise: number): string {
  const rupees = paise / 100;
  return rupees.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

function localTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AstrologerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [astrologer, setAstrologer] = useState<Astrologer | null>(null);
  const [services, setServices] = useState<AstrologerService[]>([]);
  const [reviews, setReviews] = useState<AstrologerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedService, setSelectedService] = useState<AstrologerService | null>(null);
  const [date, setDate] = useState(() => {
    const d = new Date(Date.now() + 864e5);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [mode, setMode] = useState('call');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState('सामान्य परामर्श');
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState<{ token: string } | null>(null);
  const [bookError, setBookError] = useState('');

  const loadSlots = useCallback(async () => {
    if (!selectedService) return;
    setSlots([]);
    setSelectedSlot('');
    const res = await fetchAvailability(id, date);
    if (res.success && res.data?.slots) {
      setSlots(res.data.slots);
    }
  }, [id, date, selectedService]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadSlots(), 0);
    return () => window.clearTimeout(timer);
  }, [loadSlots]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void fetchAstrologer(id).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data) {
        setAstrologer(res.data.astrologer);
        setServices(res.data.services);
        setReviews(res.data.reviews);
        if (res.data.services.length) {
          const first = res.data.services[0];
          setSelectedService(first);
          const allowed = Array.isArray(first.supported_modes) && first.supported_modes.length ? first.supported_modes : ['call'];
          setMode(allowed[0]);
        }
      } else {
        setError(res.error?.message || 'प्रोफ़ाइल नहीं मिली।');
      }
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id]);

  const submit = async () => {
    if (!selectedService || !selectedSlot || !name.trim() || !phone.trim()) return;
    setBooking(true);
    setBookError('');
    const res = await createBooking({
      astrologerId: id,
      astrologerServiceId: selectedService.id,
      clientName: name.trim(),
      phone: phone.trim(),
      topic,
      consultationMode: mode,
      preferredDate: date,
      preferredSlot: selectedSlot,
    });
    setBooking(false);
    if (res.success && res.data?.appointment) {
      setBooked({ token: res.data.appointment.token });
    } else {
      setBookError(res.error?.message || 'बुकिंग नहीं हो सकी।');
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 text-center">
        <p className="text-sm text-[var(--text-muted)]">प्रोफ़ाइल लोड हो रही है…</p>
      </main>
    );
  }

  if (error || !astrologer) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 text-center">
        <h1 className="text-xl font-bold">{error || 'ज्योतिषी नहीं मिला।'}</h1>
        <Link href="/" className="btn-outline mt-4 inline-block">← सभी ज्योतिषी</Link>
      </main>
    );
  }

  if (booked) {
    const bookedFee = selectedService ? selectedService.fee_paise : 0;
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="trust-card p-8">
          <div className="text-5xl">🎉</div>
          <h1 className="mt-4 text-xl font-bold">अपॉइंटमेंट दर्ज हो गई!</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            आपकी बुकिंग token: <strong className="text-[var(--accent)]">{booked.token}</strong>
          </p>
          {bookedFee > 0 ? (
            <>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                भुगतान के बाद बुकिंग confirm होगी। भुगतान सुरक्षित Razorpay से
                astrology.nasven.com पर होगा।
              </p>
              <a
                href={`https://astrology.nasven.com/pay/${encodeURIComponent(booked.token)}`}
                className="btn-primary mt-6 inline-block"
              >
                ₹{formatInr(bookedFee)} भुगतान करें
              </a>
            </>
          ) : (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              हमारी टीम जल्द confirm करेगी और आपको सूचित करेगी।
            </p>
          )}
          <div className="mt-4">
            <Link href="/appointments" className="btn-outline inline-block">मेरे अपॉइंटमेंट देखें</Link>
          </div>
        </div>
      </main>
    );
  }

  const feePaise = selectedService ? selectedService.fee_paise : 0;
  const supportedModes =
    selectedService && Array.isArray(selectedService.supported_modes) && selectedService.supported_modes.length
      ? selectedService.supported_modes
      : ['call'];

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <Link href="/" className="text-xs text-[var(--text-muted)] hover:text-[var(--accent)]">← सभी ज्योतिषी</Link>

      {/* Profile header */}
      <section className="trust-card p-6">
        <div className="flex items-start gap-5">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-pressed text-3xl font-bold text-accent-contrast">
            {astrologer.display_name.slice(0, 1)}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{astrologer.display_name}</h1>
              {astrologer.kyc_status === 'VERIFIED' && (
                <span className="badge-verified"><BadgeCheck className="h-3 w-3" /> Verified</span>
              )}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {astrologer.experience_years} वर्ष अनुभव</span>
              <span className="inline-flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {astrologer.languages.join(', ')}</span>
              {astrologer.avg_rating && (
                <span className="inline-flex items-center gap-1 font-bold text-[var(--gold)]">
                  <Star className="star-filled h-3.5 w-3.5" /> {astrologer.avg_rating} ({astrologer.review_count})
                </span>
              )}
            </p>
            {astrologer.bio && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{astrologer.bio}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {astrologer.specialties.map((s) => (
                <span key={s} className="chip">{s}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Service picker */}
      {services.length === 0 ? (
        <section className="trust-card p-6 text-center text-sm text-[var(--text-muted)]">
          इस ज्योतिषी ने अभी कोई सेवा प्रकाशित नहीं की है। कृपया कुछ समय बाद पुनः देखें।
        </section>
      ) : (
        <>
      <section>
        <h2 className="section-title">सेवा चुनें</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {services.map((svc) => (
            <button
              key={svc.id}
              type="button"
              aria-pressed={selectedService?.id === svc.id}
              onClick={() => {
                setSelectedService(svc);
                const allowed = Array.isArray(svc.supported_modes) && svc.supported_modes.length ? svc.supported_modes : ['call'];
                if (!allowed.includes(mode)) setMode(allowed[0]);
              }}
              className={`trust-card p-4 text-left ${selectedService?.id === svc.id ? 'border-[var(--accent)] ring-2 ring-accent-border' : ''}`}
            >
              <p className="text-sm font-bold">{svc.title}</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{svc.duration_minutes} मिनट</p>
              <p className="mt-1 text-lg font-extrabold text-[var(--accent)]">₹{formatInr(svc.fee_paise)}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Date + slot */}
      <section>
        <h2 className="section-title">समय चुनें</h2>
        <div className="mt-3 rounded-2xl border border-[var(--border)] bg-surface p-5">
          <label className="block text-sm font-semibold">
            तारीख
            <input
              type="date"
              aria-label="परामर्श तिथि"
              className="input-field mt-1"
              min={localTodayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          {slots.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {slots.map((s) => (
                <button
                  key={s.slot}
                  type="button"
                  disabled={!s.available}
                  aria-pressed={selectedSlot === s.slot}
                  onClick={() => setSelectedSlot(s.slot)}
                  className={`rounded-lg border px-3 py-1.5 text-sm transition ${
                    !s.available
                      ? 'cursor-not-allowed border-line bg-surface-2 text-muted line-through'
                      : selectedSlot === s.slot
                        ? 'border-[var(--accent)] bg-[var(--accent)] font-bold text-accent-contrast'
                        : 'border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)]'
                  }`}
                >
                  {s.slot}
                </button>
              ))}
            </div>
          )}
          {slots.length === 0 && (
            <p className="mt-3 text-xs text-[var(--text-muted)]">इस तारीख़ के लिए कोई स्लॉट उपलब्ध नहीं।</p>
          )}
        </div>
      </section>

      {/* Mode + contact */}
      <section>
        <h2 className="section-title">माध्यम व संपर्क</h2>
        <div className="mt-3 rounded-2xl border border-[var(--border)] bg-surface p-5 space-y-4">
          <div>
            <p className="mb-2 text-sm font-semibold">परामर्श कैसे लेंगे?</p>
            <div className="flex gap-2">
              {[
                { v: 'call', label: 'फ़ोन', icon: Phone },
                { v: 'video', label: 'वीडियो', icon: Video },
                { v: 'in_person', label: 'प्रत्यक्ष', icon: User },
              ].filter(({ v }) => supportedModes.includes(v)).map(({ v, label, icon: Icon }) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={mode === v}
                  onClick={() => setMode(v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold ${
                    mode === v
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-accent-contrast'
                      : 'border-[var(--border)] text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-4 w-4" /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input className="input-field" aria-label="आपका नाम" placeholder="आपका नाम *" value={name} onChange={(e) => setName(e.target.value)} />
            <input className="input-field" aria-label="फ़ोन / WhatsApp" inputMode="tel" placeholder="फ़ोन / WhatsApp *" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <select className="input-field" aria-label="विषय" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {['सामान्य परामर्श', 'कुंडली विश्लेषण', 'विवाह मिलान', 'करियर मार्गदर्शन', 'संतान', 'वास्तु', 'मुहूर्त'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {bookError && <p role="alert" className="text-sm text-danger">{bookError}</p>}
          <button
            type="button"
            disabled={!selectedSlot || booking || !name.trim() || !phone.trim()}
            onClick={() => void submit()}
            className="btn-primary w-full"
          >
            {booking ? 'बुक हो रहा है…' : `बुक करें (₹${formatInr(feePaise)})`}
          </button>
        </div>
      </section>
        </>
      )}

      {/* Reviews */}
      {reviews.length > 0 && (
        <section>
          <h2 className="section-title">यजमानों के अनुभव</h2>
          <div className="mt-3 space-y-3">
            {reviews.map((r) => (
              <div key={r.id} className="trust-card p-4">
                <div className="flex items-center gap-1">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="star-filled h-4 w-4" />
                  ))}
                </div>
                {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
