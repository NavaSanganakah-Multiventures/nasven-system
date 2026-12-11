'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Users, Loader2, ShieldCheck } from 'lucide-react';
import { Room, RoomEvent, Track } from 'livekit-client';
import { apiCall } from '@/lib/api-client';

interface TokenResponse {
  url: string;
  token: string;
  room: string;
  role: 'client' | 'astrologer';
}

/**
 * Audio-only consultation room over LiveKit.
 * The backend mints a room-scoped token; media flows through the SFU
 * (DTLS-SRTP encrypted) and never touches our servers.
 */
export function CallRoom({ appointmentId, onEnded }: { appointmentId: string; onEnded?: () => void }) {
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'connecting' | 'live' | 'error'>('connecting');
  const [error, setError] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [participants, setParticipants] = useState(0);
  const [role, setRole] = useState<'client' | 'astrologer'>('client');

  const cleanup = useCallback(async () => {
    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      room.localParticipant.setMicrophoneEnabled(false).catch(() => undefined);
      await room.disconnect().catch(() => undefined);
    }
    if (audioRef.current) audioRef.current.innerHTML = '';
  }, []);

  useEffect(() => {
    let active = true;

    const connect = async () => {
      const res = await apiCall<TokenResponse>(
        `/consultations/${encodeURIComponent(appointmentId)}/call/token`,
        { method: 'POST' },
        'bearer'
      );
      if (!active) return;
      if (!res.success || !res.data) {
        setStatus('error');
        setError(
          res.error?.code === 'TELEPHONY_NOT_CONFIGURED'
            ? 'कॉलिंग अभी सेट नहीं है — कृपया मीटिंग लिंक इस्तेमाल करें।'
            : res.error?.message || 'कॉल में शामिल नहीं हो सके।'
        );
        return;
      }
      const { url, token, role: r } = res.data;
      setRole(r);

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio && audioRef.current) {
          const el = track.attach();
          audioRef.current.appendChild(el);
        }
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((el) => el.remove());
      });
      room.on(RoomEvent.ParticipantConnected, () => {
        setParticipants(room.remoteParticipants.size + 1);
      });
      room.on(RoomEvent.ParticipantDisconnected, () => {
        setParticipants(room.remoteParticipants.size + 1);
      });
      room.on(RoomEvent.Disconnected, () => {
        setStatus((s) => (s === 'live' ? 'error' : s));
        setError((e) => e || 'कॉल कट गई।');
      });

      try {
        await room.connect(url, token);
        await room.localParticipant.setMicrophoneEnabled(true);
        if (!active) return;
        setStatus('live');
        setParticipants(room.remoteParticipants.size + 1);
      } catch (e) {
        if (!active) return;
        setStatus('error');
        setError((e as Error).message || 'कॉल कनेक्ट नहीं हुई।');
      }
    };

    void connect();
    return () => {
      active = false;
      void cleanup();
    };
  }, [appointmentId, cleanup]);

  const toggleMic = async () => {
    const room = roomRef.current;
    if (!room) return;
    const next = !micOn;
    await room.localParticipant.setMicrophoneEnabled(next);
    setMicOn(next);
  };

  const leave = async () => {
    // Tell the backend the call is over: without this the appointment stays
    // "in progress" forever and no duration is recorded.
    await apiCall(
      `/consultations/${encodeURIComponent(appointmentId)}/call/end`,
      { method: 'POST' },
      'bearer'
    ).catch(() => undefined);
    await cleanup();
    onEnded?.();
  };

  return (
    <div className="trust-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">परामर्श कॉल</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
          <ShieldCheck className="h-3 w-3" /> एन्क्रिप्टेड
        </span>
      </div>

      {status === 'connecting' && (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> कॉल से जुड़ रहे हैं…
        </p>
      )}

      {status === 'error' && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {status === 'live' && (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--success)]">
          <Users className="h-4 w-4" /> कॉल चालू है — {participants} {participants === 1 ? 'प्रतिभागी' : 'प्रतिभागी'}
          {role === 'astrologer' ? ' (ज्योतिषी)' : ''}
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void toggleMic()}
          disabled={status !== 'live'}
          className="btn-outline text-xs disabled:opacity-40"
        >
          {micOn ? <Mic className="mr-1 inline h-3.5 w-3.5" /> : <MicOff className="mr-1 inline h-3.5 w-3.5" />}
          {micOn ? 'माइक बंद करें' : 'माइक चालू करें'}
        </button>
        <button
          type="button"
          onClick={() => void leave()}
          disabled={status === 'error'}
          className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-40"
        >
          <PhoneOff className="mr-1 inline h-3.5 w-3.5" /> कॉल छोड़ें
        </button>
      </div>

      <div ref={audioRef} className="hidden" aria-hidden />
    </div>
  );
}
