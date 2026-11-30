'use client';

import { useState } from 'react';
import { CalendarCheck, CreditCard, CheckCircle2 } from 'lucide-react';
import { openRazorpayCheckout } from '@/lib/billing';
import {
  createConsultationCheckout,
  verifyConsultationPayment,
  type AppointmentRecord,
} from '@/lib/consultations';

const MODE_LABELS: Record<string, string> = {
  video: 'वीडियो कॉल (Video)',
  call: 'फ़ोन / ऑडियो कॉल',
  in_person: 'प्रत्यक्ष भेंट (In-Person)',
};

export default function ConsultConfirmationCard({
  appointment,
  onUpdated,
  onReset,
}: {
  appointment: AppointmentRecord;
  onUpdated: (next: AppointmentRecord) => void;
  onReset: () => void;
}) {
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState('');

  const feeRupees = Math.round(appointment.fee_paise / 100);
  const needsPayment = appointment.fee_paise > 0 && appointment.payment_status !== 'PAID';

  const handlePayNow = async () => {
    setPaying(true);
    setPayErr('');
    try {
      const orderRes = await createConsultationCheckout(appointment.id, appointment.token);
      if (!orderRes.success || !orderRes.data) {
        setPayErr(
          orderRes.error?.message ||
            'ऑनलाइन भुगतान अभी सक्रिय नहीं है — आपका अनुरोध दर्ज हो चुका है, टीम आपसे संपर्क करेगी।'
        );
        return;
      }

      const rzp = await openRazorpayCheckout(orderRes.data, {
        name: appointment.client_name,
        email: appointment.email || undefined,
        contact: appointment.phone,
      });

      const verifyRes = await verifyConsultationPayment(appointment.id, {
        token: appointment.token,
        ...rzp,
      });
      if (verifyRes.success && verifyRes.data?.appointment) {
        onUpdated(verifyRes.data.appointment);
      } else {
        setPayErr(verifyRes.error?.message || 'भुगतान सत्यापन पूरा नहीं हो सका।');
      }
    } catch (err) {
      setPayErr((err as Error).message || 'भुगतान विंडो बंद हुई।');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/20 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-emerald-300">
          <CalendarCheck className="h-6 w-6" />
          <h3 className="text-lg font-bold text-white">परामर्श अपॉइंटमेंट दर्ज हो गया है</h3>
        </div>
        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
          {appointment.token}
        </span>
      </div>

      <p className="text-xs text-slate-300">
        कृपया यह टोकन संख्या सुरक्षित रखें। इसी टोकन और फ़ोन के अंतिम 4 अंकों से आप नीचे स्टेटस देख सकते हैं।
      </p>

      <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs sm:grid-cols-2">
        <div>
          <span className="text-slate-400">परामर्श श्रेणी: </span>
          <span className="font-semibold text-white">{appointment.service_title || appointment.topic}</span>
        </div>
        <div>
          <span className="text-slate-400">तिथि व स्लॉट: </span>
          <span className="font-semibold text-amber-300">
            {appointment.preferred_date} • {appointment.preferred_slot} IST
          </span>
        </div>
        <div>
          <span className="text-slate-400">माध्यम: </span>
          <span className="text-slate-200">{MODE_LABELS[appointment.consultation_mode] || appointment.consultation_mode}</span>
        </div>
        <div>
          <span className="text-slate-400">स्थिति / शुल्क: </span>
          <span className="font-semibold text-emerald-300">
            {appointment.status} •{' '}
            {appointment.fee_paise > 0
              ? `₹${feeRupees.toLocaleString('en-IN')} (${appointment.payment_status})`
              : 'निःशुल्क अनुरोध'}
          </span>
        </div>
      </div>

      {appointment.payment_status === 'PAID' && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          शुल्क भुगतान प्राप्त हो चुका है और आपका स्लॉट पक्का (Confirmed) कर दिया गया है।
        </div>
      )}

      {needsPayment && (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-xs text-slate-300">
            स्लॉट को तुरंत पक्का (Confirm) करने के लिए ₹{feeRupees.toLocaleString('en-IN')} का ऑनलाइन भुगतान करें (या कॉल कन्फर्मेशन की प्रतीक्षा करें):
          </p>
          <button
            type="button"
            onClick={handlePayNow}
            disabled={paying}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" />
            {paying ? 'भुगतान विंडो खुल रही है…' : `₹${feeRupees.toLocaleString('en-IN')} भुगतान करके स्लॉट पक्का करें`}
          </button>
          {payErr && <p className="text-xs text-amber-300">{payErr}</p>}
        </div>
      )}

      <button
        type="button"
        onClick={onReset}
        className="text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline"
      >
        एक और अपॉइंटमेंट बुक करें →
      </button>
    </div>
  );
}
