'use client';

import { CalendarClock, ArrowRight, UserRound } from 'lucide-react';
import type { AppointmentRecord } from '@/lib/consultations';
import ReviewForm from './astrologer/ReviewForm';

export default function MyConsultationsSection({
  appointments,
}: {
  appointments: AppointmentRecord[];
}) {
  return (
    <section className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <CalendarClock className="h-5 w-5 text-amber-400" /> मेरे परामर्श अपॉइंटमेंट्स
        </h2>
        <a
          href="https://consult.astro.nasven.com"
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-accent-contrast hover:bg-amber-400"
        >
          ज्योतिषी से परामर्श बुक करें <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>

      {appointments.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 text-sm text-slate-400">
          अभी कोई परामर्श अपॉइंटमेंट बुक नहीं है। अपनी जन्मपत्रिका या विषय पर मार्गदर्शन हेतु ऊपर दिए बटन से स्लॉट बुक करें।
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {appointments.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-amber-300">{a.token}</span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-white">
                  {a.status}
                </span>
              </div>
              <p className="font-semibold text-white">{a.service_title || a.topic}</p>
              {a.astrologer_name && (
                <p className="inline-flex items-center gap-1 text-amber-300">
                  <UserRound className="h-3 w-3" /> {a.astrologer_name}
                </p>
              )}
              <p className="text-slate-400">
                {a.preferred_date} • {a.preferred_slot} IST ({a.consultation_mode})
              </p>
              <p className="text-slate-500">
                शुल्क: {a.fee_paise > 0 ? `₹${Math.round(a.fee_paise / 100)} (${a.payment_status})` : 'निःशुल्क अनुरोध'}
              </p>
              {(() => {
                if (!a.meeting_link) return null;
                try {
                  const u = new URL(a.meeting_link);
                  if (u.protocol !== 'https:' || u.username || u.password) return null;
                  return (
                    <a
                      href={u.href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-emerald-300 underline"
                    >
                      मीटिंग लिंक खोलें →
                    </a>
                  );
                } catch {
                  return null;
                }
              })()}
              {a.status === 'COMPLETED' && a.astrologer_id && (
                <ReviewForm appointmentId={a.id} />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
