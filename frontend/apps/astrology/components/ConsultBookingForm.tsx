'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { POPULAR_CITIES } from '@/components/CitySearchInput';
import { listKundlis } from '@/lib/tools';
import type { SavedKundli } from '@/lib/types';
import {
  createConsultationBooking,
  fetchConsultationServices,
  fetchSlotAvailability,
  type AppointmentRecord,
  type ConsultationMode,
  type ConsultationService,
  type SlotAvailability,
} from '@/lib/consultations';
import { fetchAstrologerAvailability } from '@/lib/astrologers';
import ConsultBirthSection from './ConsultBirthSection';
import ConsultConfirmationCard from './ConsultConfirmationCard';
import ConsultServiceSlotPicker from './ConsultServiceSlotPicker';

const TOPICS = [
  'संपूर्ण जन्मपत्रिका विश्लेषण',
  'करियर, नौकरी एवं व्यवसाय मार्गदर्शन',
  'विवाह मिलान एवं मांगलिक विचार',
  'शुभ मुहूर्त चयन',
  'शिक्षा एवं संतान विचार',
  'वास्तु एवं पारिवारिक परामर्श',
];

function defaultTomorrow(): string {
  const d = new Date(Date.now() + 864e5);
  return d.toISOString().slice(0, 10);
}

export interface InitialBirthPrefill {
  dob?: string;
  tob?: string;
  lat?: number;
  lon?: number;
  tz?: number;
}

/** Marketplace mode: book one specific astrologer instead of the org-wide slot. */
export interface AstrologerBookingPrefill {
  id: string;
  name: string;
  services: ConsultationService[];
}

function resolvePlaceLabel(lat?: number, lon?: number): string {
  if (lat === undefined || lon === undefined) return 'New Delhi';
  const hit = POPULAR_CITIES.find((c) => Math.abs(c.lat - lat) < 0.03 && Math.abs(c.lon - lon) < 0.03);
  return hit ? hit.name : `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`;
}

export default function ConsultBookingForm({
  initialTopic,
  initialBirth,
  astrologer,
}: {
  initialTopic?: string;
  initialBirth?: InitialBirthPrefill;
  astrologer?: AstrologerBookingPrefill;
}) {
  const { user } = useAuth();
  const initialServices = astrologer?.services ?? [];
  const [services, setServices] = useState<ConsultationService[]>(initialServices);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [savedKundlis, setSavedKundlis] = useState<SavedKundli[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialServices[0]?.slug || 'initial-callback');
  const [mode, setMode] = useState<ConsultationMode>(
    initialServices[0]?.supported_modes[0] || 'call'
  );
  const [preferredDate, setPreferredDate] = useState(defaultTomorrow);
  const [preferredSlot, setPreferredSlot] = useState(astrologer ? '' : '11:00 AM');

  const [clientName, setClientName] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [topic, setTopic] = useState(initialTopic || TOPICS[0]);
  const [birthDate, setBirthDate] = useState(initialBirth?.dob || '');
  const [birthTime, setBirthTime] = useState(initialBirth?.tob || '');
  const [birthPlace, setBirthPlace] = useState(() => resolvePlaceLabel(initialBirth?.lat, initialBirth?.lon));
  const [lat, setLat] = useState<number>(initialBirth?.lat ?? 28.6139);
  const [lon, setLon] = useState<number>(initialBirth?.lon ?? 77.209);
  const [tz, setTz] = useState<number>(initialBirth?.tz ?? 5.5);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState<AppointmentRecord | null>(null);

  const resolvedClientName = clientName ?? user?.name ?? '';
  const resolvedEmail = email ?? user?.email ?? '';

  useEffect(() => {
    if (!user) return;
    let active = true;
    listKundlis().then((res) => {
      if (active && res.success && res.data) setSavedKundlis(res.data);
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (astrologer) return;
    fetchConsultationServices().then((res) => {
      if (res.success && res.data?.services?.length) {
        setServices(res.data.services);
        setSelectedSlug(res.data.services[0].slug);
        setMode(res.data.services[0].supported_modes[0] || 'call');
      }
    });
  }, [astrologer]);

  useEffect(() => {
    if (!preferredDate) return;
    let active = true;
    const applySlots = (nextSlots: SlotAvailability[]) => {
      if (!active) return;
      setSlots(nextSlots);
      const firstOpen = nextSlots.find((s) => s.available);
      if (firstOpen && !nextSlots.some((s) => s.slot === preferredSlot && s.available)) {
        setPreferredSlot(firstOpen.slot);
      }
    };
    if (astrologer) {
      fetchAstrologerAvailability(astrologer.id, preferredDate).then((res) => {
        if (res.success && res.data?.slots) applySlots(res.data.slots);
        else if (active) setSlots([]);
      });
    } else {
      fetchSlotAvailability(preferredDate).then((res) => {
        if (res.success && res.data?.slots) applySlots(res.data.slots);
      });
    }
    return () => {
      active = false;
    };
  }, [preferredDate, preferredSlot, astrologer]);

  const activeService = services.find((s) => s.slug === selectedSlug) || null;
  const availableModes = activeService?.supported_modes || ['call'];

  const selectService = (svc: ConsultationService) => {
    setSelectedSlug(svc.slug);
    if (!svc.supported_modes.includes(mode)) {
      setMode(svc.supported_modes[0] || 'call');
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!preferredSlot) {
      setError('कृपया पहले कोई उपलब्ध समय-स्लॉट चुनें।');
      return;
    }
    setSubmitting(true);
    setError('');
    const astrologerService = astrologer
      ? services.find((svc) => svc.slug === selectedSlug) || null
      : null;
    const res = await createConsultationBooking({
      serviceSlug: astrologer ? undefined : selectedSlug,
      astrologerId: astrologer?.id,
      astrologerServiceId: astrologerService?.id,
      clientName: resolvedClientName,
      phone,
      email: resolvedEmail || undefined,
      birthDate: birthDate || undefined,
      birthTime: birthTime || undefined,
      birthPlace: birthDate ? birthPlace : undefined,
      latitude: birthDate ? lat : undefined,
      longitude: birthDate ? lon : undefined,
      timezoneOffset: tz,
      topic,
      consultationMode: mode,
      preferredDate,
      preferredSlot,
      notes: notes || undefined,
    });
    setSubmitting(false);
    if (res.success && res.data?.appointment) {
      setBooked(res.data.appointment);
    } else {
      setError(res.error?.message || 'अपॉइंटमेंट बुक करने में समस्या आई।');
    }
  };

  if (booked) {
    return (
      <ConsultConfirmationCard
        appointment={booked}
        onUpdated={setBooked}
        onReset={() => setBooked(null)}
      />
    );
  }

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <form onSubmit={onSubmit} className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
      {astrologer && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          आप <strong className="text-amber-300">{astrologer.name}</strong> जी के साथ परामर्श बुक कर रहे हैं।
        </div>
      )}
      <ConsultServiceSlotPicker
        services={services}
        selectedSlug={selectedSlug}
        onSelectService={selectService}
        mode={mode}
        availableModes={availableModes}
        onSelectMode={setMode}
        preferredDate={preferredDate}
        onChangeDate={setPreferredDate}
        slots={slots}
        preferredSlot={preferredSlot}
        onSelectSlot={setPreferredSlot}
        inputCls={inputCls}
      />

      {/* 3. Contact & Topic */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">आपका पूरा नाम *</span>
          <input className={inputCls} value={resolvedClientName} onChange={(e) => setClientName(e.target.value)} required />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">फ़ोन / WhatsApp नंबर *</span>
          <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98XXXXXXXX" required />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">ईमेल पता (पुष्टि संदेश हेतु)</span>
          <input type="email" className={inputCls} value={resolvedEmail} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">परामर्श विषय *</span>
          <select className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>

      <ConsultBirthSection
        savedKundlis={savedKundlis}
        birthDate={birthDate}
        setBirthDate={setBirthDate}
        birthTime={birthTime}
        setBirthTime={setBirthTime}
        birthPlace={birthPlace}
        onSelectCity={(c) => {
          setBirthPlace(c.name);
          setLat(c.lat);
          setLon(c.lon);
          setTz(c.tz);
        }}
        notes={notes}
        setNotes={setNotes}
        onPickSaved={(picked) => {
          setBirthDate(picked.date_of_birth);
          setBirthTime(picked.time_of_birth);
          setBirthPlace(resolvePlaceLabel(picked.latitude, picked.longitude));
          setLat(picked.latitude);
          setLon(picked.longitude);
          setTz(picked.timezone);
        }}
        inputCls={inputCls}
      />

      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
      >
        {submitting ? 'अपॉइंटमेंट दर्ज हो रहा है…' : 'परामर्श अपॉइंटमेंट बुक करें'}
      </button>
    </form>
  );
}
