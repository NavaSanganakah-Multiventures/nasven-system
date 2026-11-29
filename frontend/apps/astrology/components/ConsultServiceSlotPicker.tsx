'use client';

import type {
  ConsultationMode,
  ConsultationService,
  SlotAvailability,
} from '@/lib/consultations';

const MODE_LABELS: Record<ConsultationMode, string> = {
  call: '📞 फ़ोन / ऑडियो कॉल',
  video: '🎥 वीडियो कॉल',
  in_person: '🏛️ प्रत्यक्ष भेंट (आश्रम/कार्यालय)',
};

interface Props {
  services: ConsultationService[];
  selectedSlug: string;
  onSelectService: (svc: ConsultationService) => void;
  mode: ConsultationMode;
  availableModes: ConsultationMode[];
  onSelectMode: (mode: ConsultationMode) => void;
  preferredDate: string;
  onChangeDate: (date: string) => void;
  slots: SlotAvailability[];
  preferredSlot: string;
  onSelectSlot: (slot: string) => void;
  inputCls: string;
}

export default function ConsultServiceSlotPicker({
  services,
  selectedSlug,
  onSelectService,
  mode,
  availableModes,
  onSelectMode,
  preferredDate,
  onChangeDate,
  slots,
  preferredSlot,
  onSelectSlot,
  inputCls,
}: Props) {
  return (
    <>
      <div>
        <h3 className="mb-3 text-sm font-semibold text-amber-300">1️⃣ परामर्श प्रकार चुनें</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {services.map((svc) => {
            const active = svc.slug === selectedSlug;
            const rupees = Math.round(svc.fee_paise / 100);
            return (
              <button
                key={svc.slug}
                type="button"
                onClick={() => onSelectService(svc)}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{svc.title}</span>
                  <span className="shrink-0 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                    {rupees > 0 ? `₹${rupees.toLocaleString('en-IN')}` : 'निःशुल्क'}
                  </span>
                </div>
                {svc.subtitle && <p className="mt-1.5 text-xs text-slate-400">{svc.subtitle}</p>}
                <p className="mt-2 text-[11px] text-slate-500">अवधि: {svc.duration_minutes} मिनट</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs text-slate-300">2️⃣ पसंदीदा तिथि चुनें *</span>
          <input
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            className={inputCls}
            value={preferredDate}
            onChange={(e) => onChangeDate(e.target.value)}
            required
          />
        </label>
        <div>
          <span className="mb-1 block text-xs text-slate-300">परामर्श माध्यम चुनें *</span>
          <div className="flex flex-wrap gap-2">
            {availableModes.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSelectMode(m)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  mode === m
                    ? 'border-amber-500 bg-amber-500 text-black'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
                }`}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="mb-2 block text-xs text-slate-300">उपलब्ध समय-स्लॉट (IST) *</span>
        <div className="flex flex-wrap gap-2">
          {slots.map((s) => (
            <button
              key={s.slot}
              type="button"
              disabled={!s.available}
              onClick={() => onSelectSlot(s.slot)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                !s.available
                  ? 'cursor-not-allowed border-slate-800 bg-slate-950 text-slate-600 line-through'
                  : preferredSlot === s.slot
                    ? 'border-amber-500 bg-amber-500 text-black'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-amber-500/50'
              }`}
            >
              {s.slot}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
