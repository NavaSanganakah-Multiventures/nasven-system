'use client';

import { useState } from 'react';
import { Phone, PhoneOff, Loader2 } from 'lucide-react';
import { apiCall } from '@/lib/api-client';
import type { Appointment } from '@/lib/types';

/**
 * Voice-call controls for a confirmed call-mode appointment.
 * Starts/ends the Asterisk bridge through the backend; the Jitsi meeting
 * link stays visible as a fallback when telephony is not configured.
 */
export function CallControls({ appointment }: { appointment: Appointment }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [active, setActive] = useState(
    appointment.call_status === 'RINGING' || appointment.call_status === 'IN_PROGRESS'
  );

  const eligible =
    appointment.consultation_mode === 'call' &&
    appointment.status === 'CONFIRMED' &&
    (appointment.payment_status === 'PAID' || appointment.fee_paise <= 0);

  if (!eligible) return null;

  const start = async () => {
    setBusy(true);
    setNotice('');
    const res = await apiCall<{ call: { room: string } }>(
      `/consultations/${encodeURIComponent(appointment.id)}/call`,
      { method: 'POST' },
      'bearer'
    );
    setBusy(false);
    if (res.success) {
      setActive(true);
    } else if (res.error?.code === 'TELEPHONY_NOT_CONFIGURED') {
      setNotice('टेलीफ़ोनी अभी सेट नहीं है — ऊपर मीटिंग लिंक से जुड़ें।');
    } else if (res.error?.code === 'ASTROLOGER_NOT_ON_PBX') {
      setNotice('ज्योतिषी की फ़ोन एक्सटेंशन अभी सेट नहीं है — मीटिंग लिंक इस्तेमाल करें।');
    } else {
      setNotice(res.error?.message || 'कॉल शुरू नहीं हो सकी।');
    }
  };

  const end = async () => {
    setBusy(true);
    await apiCall<{ callStatus: string }>(
      `/consultations/${encodeURIComponent(appointment.id)}/call/end`,
      { method: 'POST' },
      'bearer'
    );
    setBusy(false);
    setActive(false);
    setNotice('कॉल समाप्त।');
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {active ? (
        <button type="button" disabled={busy} onClick={() => void end()} className="btn-outline text-xs">
          <PhoneOff className="mr-1 inline h-3.5 w-3.5" /> कॉल बंद करें
        </button>
      ) : (
        <button type="button" disabled={busy} onClick={() => void start()} className="btn-primary text-xs">
          {busy ? (
            <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" />
          ) : (
            <Phone className="mr-1 inline h-3.5 w-3.5" />
          )}
          कॉल शुरू करें
        </button>
      )}
      {active && (
        <span className="text-xs font-semibold text-[var(--success)]">कॉल चल रही है…</span>
      )}
      {notice && <span className="text-xs text-[var(--text-muted)]">{notice}</span>}
    </div>
  );
}
