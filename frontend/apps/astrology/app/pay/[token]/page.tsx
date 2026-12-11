'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';
import {
  createConsultationCheckout,
  trackConsultationBooking,
  verifyConsultationPayment,
  type AppointmentRecord,
} from '@/lib/consultations';
import { openRazorpayCheckout } from '@/lib/billing';

const CONSULT_URL = 'https://consult.astro.nasven.com';

/**
 * Consultation payment page on the VERIFIED Razorpay domain
 * (astrology.nasven.com). The consult marketplace sends the booking token
 * here after the astrologer is chosen; payment is collected on this site
 * and the appointment is confirmed by the same backend webhook.
 */
export default function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [appointment, setAppointment] = useState<AppointmentRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [paid, setPaid] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    // A malformed percent-escape makes decodeURIComponent throw; that must be
    // a friendly message, not a blank page.
    let decoded = '';
    try {
      decoded = decodeURIComponent(token);
    } catch {
      setLoading(false);
      setError('बुकिंग लिंक सही नहीं है — कृपया ज्योतिषी से दोबारा लिंक लें।');
      return;
    }
    const res = await trackConsultationBooking(decoded);
    setLoading(false);
    if (res.success && res.data?.appointment) {
      setAppointment(res.data.appointment);
      setPaid(res.data.appointment.payment_status === 'PAID');
    } else {
      setError(res.error?.message || 'बुकिंग नहीं मिली — token जाँचें।');
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const pay = async () => {
    if (!appointment) return;
    setPaying(true);
    setError('');
    try {
      const created = await createConsultationCheckout(appointment.id, appointment.token);
      if (!created.success || !created.data) {
        throw new Error(created.error?.message || 'भुगतान ऑर्डर नहीं बना।');
      }
      const payment = await openRazorpayCheckout(created.data, {
        name: appointment.client_name,
        email: appointment.email || undefined,
        contact: appointment.phone,
      });
      const verified = await verifyConsultationPayment(appointment.id, {
        token: appointment.token,
        ...payment,
      });
      if (!verified.success) {
        throw new Error(verified.error?.message || 'भुगतान सत्यापित नहीं हुआ।');
      }
      setPaid(true);
      setAppointment(verified.data?.appointment ?? appointment);
    } catch (e) {
      setError((e as Error).message || 'भुगतान नहीं हो सका।');
    } finally {
      setPaying(false);
    }
  };

  // Paise → rupees: truncate instead of round, so a ₹99.50 fee is never
  // shown as ₹100 (the charged amount comes from the server anyway).
  const fee = appointment ? Math.floor(appointment.fee_paise / 100) : 0;

  return (
    <main className="mx-auto max-w-lg px-4 py-14">
      <h1 className="sr-only">परामर्श भुगतान</h1>
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-7">
        <div className="flex items-center gap-2 text-xs text-emerald-300">
          <ShieldCheck className="h-4 w-4" /> सुरक्षित Razorpay भुगतान — astrology.nasven.com
        </div>

        {loading && (
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-300" role="status" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" /> बुकिंग जाँची जा रही है…
          </p>
        )}

        {!loading && error && !appointment && (
          <p
            className="mt-5 rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-sm text-red-300"
            role="alert"
          >
            {error}
          </p>
        )}

        {appointment && (
          <>
            <h1 className="mt-4 text-xl font-bold text-white">परामर्श भुगतान</h1>
            <div className="mt-4 space-y-1.5 text-sm text-slate-300">
              <p>
                <span className="text-slate-400">ज्योतिषी:</span>{' '}
                {appointment.astrologer_name || appointment.astrologer_service_title || 'परामर्श'}
              </p>
              <p>
                <span className="text-slate-400">समय:</span> {appointment.preferred_date} • {appointment.preferred_slot}
              </p>
              <p>
                <span className="text-slate-400">यजमान:</span> {appointment.client_name} ({appointment.phone})
              </p>
              <p className="font-mono text-xs text-amber-300">Token: {appointment.token}</p>
            </div>

            {paid ? (
              <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" /> भुगतान सफल — बुकिंग confirm हो गई
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  ज्योतिषी को सूचना भेज दी गई है। समय पर कॉल में जुड़ें।
                </p>
                <Link href={`${CONSULT_URL}/appointments`} className="mt-4 inline-flex items-center gap-1 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black">
                  अपने अपॉइंटमेंट देखें <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : fee <= 0 ? (
              <p className="mt-6 rounded-xl border border-slate-700 bg-slate-950/50 p-4 text-sm text-slate-300">
                इस परामर्श के लिए कोई भुगतान आवश्यक नहीं है।
              </p>
            ) : (
              <>
                <p className="mt-6 text-3xl font-extrabold text-white">₹{fee.toLocaleString('en-IN')}</p>
                <button
                  type="button"
                  disabled={paying}
                  onClick={() => void pay()}
                  className="mt-4 w-full rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-black hover:bg-amber-400 disabled:opacity-50"
                >
                  {paying ? 'भुगतान खुल रहा है…' : `Razorpay से ₹${fee.toLocaleString('en-IN')} भुगतान करें`}
                </button>
                {error && (
                  <p className="mt-3 text-xs text-red-400" role="alert" aria-live="assertive">
                    {error}
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
