'use client';

import { useEffect, useState, FormEvent } from 'react';
import CitySearchInput from '@/components/CitySearchInput';
import { useAuth } from '@/components/AuthProvider';
import {
  createConsultationBooking,
  fetchConsultationServices,
  fetchSlotAvailability,
  type AppointmentRecord,
  type ConsultationMode,
  type ConsultationService,
  type SlotAvailability,
} from '@/lib/consultations';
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

export default function ConsultBookingForm({ initialTopic }: { initialTopic?: string }) {
  const { user } = useAuth();
  const [services, setServices] = useState<ConsultationService[]>([]);
  const [slots, setSlots] = useState<SlotAvailability[]>([]);
  const [selectedSlug, setSelectedSlug] = useState('initial-callback');
  const [mode, setMode] = useState<ConsultationMode>('call');
  const [preferredDate, setPreferredDate] = useState(defaultTomorrow);
  const [preferredSlot, setPreferredSlot] = useState('11:00 AM');

  const [clientName, setClientName] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [topic, setTopic] = useState(initialTopic || TOPICS[0]);
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('New Delhi');
  const [lat, setLat] = useState<number>(28.6139);
  const [lon, setLon] = useState<number>(77.209);
  const [tz, setTz] = useState<number>(5.5);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [booked, setBooked] = useState<AppointmentRecord | null>(null);

  const resolvedClientName = clientName ?? user?.name ?? '';
  const resolvedEmail = email ?? user?.email ?? '';

  useEffect(() => {
    fetchConsultationServices().then((res) => {
      if (res.success && res.data?.services?.length) {
        setServices(res.data.services);
        setSelectedSlug(res.data.services[0].slug);
        setMode(res.data.services[0].supported_modes[0] || 'call');
      }
    });
  }, []);

  useEffect(() => {
    if (!preferredDate) return;
    fetchSlotAvailability(preferredDate).then((res) => {
      if (res.success && res.data?.slots) {
        setSlots(res.data.slots);
        const firstOpen = res.data.slots.find((s) => s.available);
        if (firstOpen && !res.data.slots.some((s) => s.slot === preferredSlot && s.available)) {
          setPreferredSlot(firstOpen.slot);
        }
      }
    });
  }, [preferredDate, preferredSlot]);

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
    setSubmitting(true);
    setError('');
    const res = await createConsultationBooking({
      serviceSlug: selectedSlug,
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

      {/* 4. Optional Birth Details */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
        <p className="text-xs font-semibold text-slate-300">3️⃣ जन्म विवरण (वैकल्पिक — कुंडली तैयारी हेतु)</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">जन्म तिथि</span>
            <input type="date" className={inputCls} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-400">जन्म समय</span>
            <input type="time" className={inputCls} value={birthTime} onChange={(e) => setBirthTime(e.target.value)} />
          </label>
          <div>
            <span className="mb-1 block text-xs text-slate-400">जन्म स्थान</span>
            <CitySearchInput
              selectedCityName={birthPlace}
              onSelect={(c) => {
                setBirthPlace(c.name);
                setLat(c.lat);
                setLon(c.lon);
                setTz(c.tz);
              }}
            />
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-slate-400">आपका प्रश्न या विशेष विवरण</span>
          <textarea
            rows={2}
            className={inputCls}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="अपनी प्रमुख जिज्ञासा संक्षेप में लिखें…"
          />
        </label>
      </div>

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
