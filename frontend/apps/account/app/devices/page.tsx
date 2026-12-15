'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Globe,
  KeyRound,
  LogOut,
  Monitor,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ApiError, deleteJson, getJson, postJson } from '../../lib/api';

/**
 * "Logged-in devices" — every active NASVEN session for this account, with
 * remote sign-out. Backend: GET /api/v1/auth/sessions (+ device metadata from
 * X-Device-Id / X-Client-Platform, PR #586), DELETE /sessions/:id,
 * POST /sessions/revoke-others, POST /sessions/revoke-all.
 *
 * Signed-out visitors are sent to the login page; the page re-checks the
 * session cookie on load and after every action.
 */

interface DeviceSession {
  id: string;
  ipAddress: string;
  userAgent: string;
  deviceSummary: string;
  deviceId: string | null;
  deviceName: string | null;
  platform: string | null;
  isCurrent: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

interface SessionsResponse {
  success?: boolean;
  data?: { total?: number; sessions?: DeviceSession[] };
}

type PageState = 'checking' | 'loading' | 'ready' | 'login-required' | 'failed';
type ConfirmTarget = { kind: 'one'; id: string } | { kind: 'others' } | { kind: 'all' } | null;

const PLATFORM_LABEL: Record<string, string> = {
  web: 'वेब ब्राउज़र',
  android: 'Android ऐप',
  ios: 'iOS ऐप',
  desktop: 'डेस्कटॉप',
  api: 'API',
};

function PlatformIcon({ platform }: { platform: string | null }) {
  const className = 'h-5 w-5 text-saffron-300';
  if (platform === 'android' || platform === 'ios') return <Smartphone className={className} aria-hidden="true" />;
  if (platform === 'api') return <KeyRound className={className} aria-hidden="true" />;
  if (platform === 'desktop' || platform === 'web' || platform === null) return <Monitor className={className} aria-hidden="true" />;
  return <Globe className={className} aria-hidden="true" />;
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('hi-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function DevicesPage() {
  const [state, setState] = useState<PageState>('checking');
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmTarget>(null);
  const [busy, setBusy] = useState(false);

  const loadSessions = useCallback(async (): Promise<boolean> => {
    try {
      const res = await getJson<SessionsResponse>('/api/v1/auth/sessions');
      setSessions(res.data?.sessions ?? []);
      setError(null);
      setState('ready');
      return true;
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      if (status === 401 || status === 403) {
        setState('login-required');
        return false;
      }
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'डिवाइस सूची लोड नहीं हो सकी। दोबारा कोशिश कीजिए।',
      );
      setState('failed');
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await getJson('/api/v1/auth/me');
      } catch (cause) {
        const status = cause instanceof ApiError ? cause.status : 0;
        if (!active) return;
        if (status === 401 || status === 403) {
          setState('login-required');
          return;
        }
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'सत्र जाँचा नहीं जा सका। इंटरनेट जाँचकर दोबारा कोशिश कीजिए।',
        );
        setState('failed');
        return;
      }
      if (!active) return;
      setState('loading');
      await loadSessions();
    })();
    return () => {
      active = false;
    };
  }, [loadSessions]);

  async function revokeOne(session: DeviceSession) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await deleteJson(`/api/v1/auth/sessions/${encodeURIComponent(session.id)}`);
      setConfirm(null);
      if (session.isCurrent) {
        window.location.assign('/login?reason=logged_out');
        return;
      }
      await loadSessions();
      setNotice('डिवाइस से लॉगआउट हो गया है।');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'डिवाइस हटाया नहीं जा सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeOthers() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await postJson('/api/v1/auth/sessions/revoke-others', {});
      setConfirm(null);
      await loadSessions();
      setNotice('दूसरे सभी डिवाइस से लॉगआउट हो गया है। यह डिवाइस चालू है।');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'अन्य डिवाइस हटाए नहीं जा सके। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeAll() {
    setBusy(true);
    setError(null);
    try {
      await postJson('/api/v1/auth/sessions/revoke-all', {});
      window.location.assign('/login?reason=logged_out');
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : 'सभी डिवाइस से लॉगआउट नहीं हो सका। दोबारा कोशिश कीजिए।',
      );
    } finally {
      setBusy(false);
    }
  }

  const othersCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-ink-700/80 bg-ink-900/75 px-5 py-3.5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-saffron-400/40 bg-saffron-400/10 text-base font-bold text-saffron-300">
              ॐ
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-mist-100">
                NASVEN <span className="text-saffron-400">Account</span>
              </p>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-mist-400">
                Logged-in Devices
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-ink-600 bg-ink-950/80 px-3.5 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            खाता पृष्ठ
          </Link>
        </header>

        <main className="rounded-3xl border border-ink-700 bg-ink-900/85 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8">
          <div
            aria-hidden="true"
            className="mb-6 h-1 rounded-full bg-gradient-to-r from-saffron-500 via-saffron-300 to-signal-400"
          />
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-signal-400" aria-hidden="true" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-mist-100">लॉगिन किए डिवाइस</h1>
              <p className="mt-2 text-sm leading-relaxed text-mist-400">
                ये सभी डिवाइस आपके खाते में वर्तमान में लॉगिन हैं। कोई डिवाइस पहचान में न आए तो
                उसे तुरंत हटा दीजिए — उस डिवाइस का सत्र उसी क्षण समाप्त हो जाएगा।
              </p>
            </div>
          </div>

          {state === 'checking' || state === 'loading' ? (
            <p className="mt-8 inline-flex items-center gap-2.5 rounded-xl border border-ink-700 bg-ink-950/70 px-4 py-3 text-xs text-mist-300">
              <span className="h-2 w-2 rounded-full bg-saffron-400 animate-pulse" />
              डिवाइस सूची जाँची जा रही है…
            </p>
          ) : null}

          {state === 'login-required' ? (
            <div className="mt-8 rounded-2xl border border-signal-500/35 bg-signal-500/10 p-5">
              <p className="text-sm font-semibold text-mist-100">पहले लॉगिन कीजिए</p>
              <p className="mt-1 text-sm leading-relaxed text-mist-300">
                डिवाइस सूची देखने के लिए आपका सत्र आवश्यक है।
              </p>
              <Link
                href="/login?reason=login_required"
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-saffron-400 to-saffron-500 px-5 py-2.5 text-sm font-bold text-ink-950 shadow-lg shadow-saffron-500/20 transition hover:from-saffron-300 hover:to-saffron-400"
              >
                लॉगिन पृष्ठ पर जाएँ
              </Link>
            </div>
          ) : null}

          {state === 'failed' ? (
            <div className="mt-8">
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-alert-400">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error ?? 'डिवाइस सूची लोड नहीं हो सकी।'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setState('loading');
                  void loadSessions();
                }}
                className="mt-4 rounded-xl border border-ink-600 bg-ink-950/80 px-4 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50"
              >
                दोबारा कोशिश करें
              </button>
            </div>
          ) : null}

          {state === 'ready' ? (
            <>
              {notice ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-6 flex items-center gap-2 rounded-xl border border-signal-500/35 bg-signal-500/10 px-3.5 py-2.5 text-xs text-signal-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {notice}
                </p>
              ) : null}

              {error ? (
                <div role="alert" className="mt-6 flex items-start gap-2 rounded-xl border border-alert-400/40 bg-alert-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-alert-400">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}

              {sessions.length === 0 ? (
                <p className="mt-8 rounded-xl border border-ink-700 bg-ink-950/60 px-4 py-6 text-center text-sm text-mist-300">
                  कोई सक्रिय डिवाइस सत्र नहीं मिला।
                </p>
              ) : (
                <ul className="mt-6 space-y-3">
                  {sessions.map((session) => {
                    const platformLabel =
                      PLATFORM_LABEL[session.platform ?? ''] ?? session.deviceSummary;
                    const confirming = confirm?.kind === 'one' && confirm.id === session.id;
                    return (
                      <li
                        key={session.id}
                        className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ink-700/80 bg-ink-950/60 p-4"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-saffron-400/30 bg-saffron-400/10">
                            <PlatformIcon platform={session.platform} />
                          </span>
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-mist-100">
                              <span className="truncate">{session.deviceSummary}</span>
                              {session.isCurrent ? (
                                <span className="rounded-md border border-signal-500/30 bg-signal-500/10 px-2 py-0.5 text-[10px] font-medium text-signal-300">
                                  यह डिवाइस
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-1 text-xs text-mist-400">
                              {platformLabel}
                              {session.ipAddress ? ` · IP ${session.ipAddress}` : ''}
                            </p>
                            <p className="mt-0.5 text-xs text-mist-400">
                              अंतिम सक्रिय: {formatTime(session.lastActiveAt)} · लॉगिन:{' '}
                              {formatTime(session.createdAt)} · समाप्ति:{' '}
                              {formatTime(session.expiresAt)}
                            </p>
                          </div>
                        </div>

                        {confirming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-mist-300">पक्का करें?</span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void revokeOne(session)}
                              className="rounded-lg border border-alert-400/40 bg-alert-400/10 px-3 py-1.5 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                            >
                              {busy ? 'हटाया जा रहा है…' : 'हाँ, हटाएँ'}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirm(null)}
                              className="rounded-lg border border-ink-600 bg-ink-950/80 px-3 py-1.5 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50 disabled:opacity-50"
                            >
                              रद्द करें
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirm({ kind: 'one', id: session.id })}
                            aria-label={`${session.deviceSummary} से लॉगआउट करें`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-alert-400/40 bg-alert-400/10 px-3 py-1.5 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                          >
                            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                            {session.isCurrent ? 'इस डिवाइस से लॉगआउट' : 'लॉगआउट करें'}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {sessions.length > 1 ? (
                <div className="mt-8 flex flex-col gap-4 border-t border-ink-700/80 pt-6 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-relaxed text-mist-400">
                    {othersCount} अन्य डिवाइस लॉगिन हैं। संदेह हो तो सभी जगह से एक साथ लॉगआउट कर
                    लें — फिर से लॉगिन करने पर नया सत्र बनेगा।
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {confirm?.kind === 'others' ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void revokeOthers()}
                          className="rounded-xl border border-alert-400/40 bg-alert-400/10 px-4 py-2 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                        >
                          {busy ? 'हटाया जा रहा है…' : 'हाँ, दूसरे सब हटाएँ'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirm(null)}
                          className="rounded-xl border border-ink-600 bg-ink-950/80 px-4 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50 disabled:opacity-50"
                        >
                          रद्द करें
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'others' })}
                        className="rounded-xl border border-ink-600 bg-ink-950/80 px-4 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50 disabled:opacity-50"
                      >
                        दूसरे सभी से लॉगआउट
                      </button>
                    )}

                    {confirm?.kind === 'all' ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void revokeAll()}
                          className="rounded-xl border border-alert-400/40 bg-alert-400/10 px-4 py-2 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                        >
                          {busy ? 'लॉगआउट हो रहा है…' : 'हाँ, हर जगह से लॉगआउट'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirm(null)}
                          className="rounded-xl border border-ink-600 bg-ink-950/80 px-4 py-2 text-xs font-semibold text-mist-100 transition hover:border-saffron-400/50 disabled:opacity-50"
                        >
                          रद्द करें
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirm({ kind: 'all' })}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-alert-400/40 bg-alert-400/10 px-4 py-2 text-xs font-semibold text-alert-400 transition hover:bg-alert-400/20 disabled:opacity-50"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        हर जगह से लॉगआउट
                      </button>
                    )}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          <p className="mt-8 border-t border-ink-700/70 pt-4 text-xs leading-relaxed text-mist-400">
            नया डिवाइस लॉगिन होने पर आपके ईमेल पर सुरक्षा सूचना पहले से जाती है। पहचान न मिलने
            पर पासवर्ड बदलना और सभी डिवाइस से लॉगआउट करना सबसे सुरक्षित है।
          </p>
        </main>
      </div>
    </div>
  );
}
