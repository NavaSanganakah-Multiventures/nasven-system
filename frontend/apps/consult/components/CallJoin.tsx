'use client';

import { useState } from 'react';
import { Phone } from 'lucide-react';
import { CallRoom } from './CallRoom';

interface CallableAppointment {
  id: string;
  consultation_mode: string;
  status: string;
  payment_status: string;
  fee_paise?: number;
}

/**
 * "कॉल में शामिल हों" — expands the LiveKit room inline.
 * Shown for confirmed, paid call/video appointments.
 */
export function CallJoin({ appointment }: { appointment: CallableAppointment }) {
  const [open, setOpen] = useState(false);

  const eligible =
    (appointment.consultation_mode === 'call' || appointment.consultation_mode === 'video') &&
    appointment.status === 'CONFIRMED' &&
    (appointment.payment_status === 'PAID' || (appointment.fee_paise ?? 0) <= 0);

  if (!eligible) return null;

  if (open) {
    return (
      <div className="mt-3">
        <CallRoom appointmentId={appointment.id} onEnded={() => setOpen(false)} />
      </div>
    );
  }

  // A video appointment still joins an audio room today, so the label says
  // "call" rather than promising a video that never starts.
  return (
    <button type="button" onClick={() => setOpen(true)} className="btn-primary mt-3 text-xs">
      <Phone className="mr-1 inline h-3.5 w-3.5" /> कॉल में शामिल हों
    </button>
  );
}
