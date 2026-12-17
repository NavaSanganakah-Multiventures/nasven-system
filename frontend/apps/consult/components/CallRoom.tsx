'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Users, Loader2, ShieldCheck, WifiOff } from 'lucide-react';
import { Room, RoomEvent, Track } from 'livekit-client';
import { apiCall } from '@/lib/api-client';

interface TokenResponse {
  url: string;
  token: string;
  room: string;
  role: 'client' | 'astrologer';
}

type CallStatus = 'connecting' | 'live' | 'reconnecting' | 'error';

/**
 * Consultation room over LiveKit.
 *
 * The backend mints a room-scoped token; media flows through the SFU
 * (DTLS-SRTP encrypted) and never touches our servers. Rule 18: the client
 * only speaks to the LiveKit server, never to our API for media.
 *
 * Note: the room is audio-only for now. A `video` appointment still gets an
 * audio room — the UI says so plainly instead of showing a video button that
 * would do nothing.
 */
export function CallRoom({ appointmentId, onEnded }: { appointmentId: string; onEnded?: () => void }) {
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<CallStatus>('connecting');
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
      // A brief network drop is a reconnect, not a failed call: show the
      // reconnecting state instead of telling the user the call ended.
      room.on(RoomEvent.Reconnecting, () => {
        if (active) setStatus('reconnecting');
      });
      room.on(RoomEvent.Reconnected, () => {
        if (active) {
          setStatus('live');
          setError('');
        }
      });
      room.on(RoomEvent.Disconnected, () => {
        setStatus((s) => (s === 'live' || s === 'reconnecting' ? 'error' : s));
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
    await cleanup();
    onEnded?.();
  };

  const live = status === 'live' || status === 'reconnecting';
  // During a reconnection the media stream is down, so the mic toggle would
  // silently do nothing — it stays disabled until the room is connected again.
  const micUsable = status === 'live';

  return (
    <div className="trust-card p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">परामर्श कॉल</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
          <ShieldCheck className="h-3 w-3" /> एन्क्रिप्टेड
        </span>
      </div>

      {/* Status changes are announced to screen readers, not only drawn. */}
      <p className="sr-only" role="status" aria-live="polite">
        {status === 'connecting' && 'कॉल से जुड़ रहे हैं'}
        {status === 'reconnecting' && 'कॉल फिर से जुड़ रही है'}
        {status === 'live' && `कॉल चालू है, ${participants} प्रतिभागी`}
        {status === 'error' && 'कॉल नहीं जुड़ सकी'}
      </p>

      {status === 'connecting' && (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> कॉल से जुड़ रहे हैं…
        </p>
      )}

      {status === 'reconnecting' && (
        <p className="mt-4 flex items-center gap-2 text-sm text-amber-700">
          <WifiOff className="h-4 w-4" /> नेटवर्क डिले — कॉल फिर से जुड़ रही है…
        </p>
      )}

      {status === 'error' && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {live && (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--success)]">
          <Users className="h-4 w-4" /> कॉल चालू है — {participants} {participants === 1 ? 'प्रतिभागी' : 'प्रतिभागी'}
          {role === 'astrologer' ? ' (ज्योतिषी)' : ''}
        </p>
      )}

      <p className="mt-2 text-xs text-[var(--text-muted)]">यह कॉल ऑडियो-ओनली है — वीडियो अभी उपलब्ध नहीं है।</p>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void toggleMic()}
          disabled={!micUsable}
          className="btn-outline text-xs disabled:opacity-40"
        >
          {micOn ? <Mic className="mr-1 inline h-3.5 w-3.5" /> : <MicOff className="mr-1 inline h-3.5 w-3.5" />}
          {micOn ? 'माइक बंद करें' : 'माइक चालू करें'}
        </button>
        <button
          type="button"
          onClick={() => void leave()}
          disabled={status === 'error'}
          className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-accent-contrast hover:bg-red-700 disabled:opacity-40"
        >
          <PhoneOff className="mr-1 inline h-3.5 w-3.5" /> कॉल छोड़ें
        </button>
      </div>

      <div ref={audioRef} className="hidden" aria-hidden />
    </div>
  );
}
