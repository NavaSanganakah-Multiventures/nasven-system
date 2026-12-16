'use client';

// Astrology NASA — API key card.
//
// Keys are stored server-side as SHA-256 digests only (migration 0064), so
// the plaintext can never be shown again after creation. This card therefore
// has three states: a just-revealed key (from /profile auto-create or a
// regenerate in this session), a masked key (last4), and no key yet. The
// regenerate button mints a fresh key — the old one stops working at once —
// and shows the new plaintext exactly once.

import { useState } from 'react';
import { Copy, Check, KeyRound, RefreshCw } from 'lucide-react';
import { regenerateApiKey, reauthenticate, saveApiKeyLocally } from '@/lib/auth';

export default function ApiKeyCard({
  apiKey,
  apiKeyLast4,
  onRegenerated,
}: {
  apiKey: string | null;
  apiKeyLast4?: string | null;
  onRegenerated?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthRetried, setReauthRetried] = useState(false);

  const visibleKey = revealed || apiKey;

  const copy = async () => {
    if (!visibleKey) return;
    try {
      await navigator.clipboard.writeText(visibleKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const regenerate = async () => {
    setBusy(true);
    setError('');
    const res = await regenerateApiKey();
    setBusy(false);
    if (res.success && res.data?.apiKey) {
      setRevealed(res.data.apiKey);
      saveApiKeyLocally(res.data.apiKey);
      onRegenerated?.();
    } else if (res.error?.code === 'REAUTH_REQUIRED' && !reauthRetried) {
      // Step-up gate: ask for the account password, re-authenticate, retry
      // once. A second REAUTH_REQUIRED after the retry is a hard error.
      setNeedsReauth(true);
      setError('सुरक्षा हेतु इस क्रिया से पहले पुनः प्रमाणीकरण आवश्यक है।');
    } else if (res.error?.code === 'REAUTH_REQUIRED') {
      setError('पुनः प्रमाणीकरण के बाद भी कुंजी नहीं बन सकी। कृपया लॉगिन करके पुनः प्रयास करें।');
    } else {
      setError(res.error?.message || 'नई कुंजी नहीं बन सकी। कृपया पुनः प्रयास करें।');
    }
  };

  const confirmReauth = async () => {
    if (!reauthPassword) return;
    setBusy(true);
    setError('');
    const res = await reauthenticate(reauthPassword);
    setReauthPassword('');
    if (!res.success) {
      setBusy(false);
      setError(res.error?.message || 'पुनः प्रमाणीकरण विफल रहा।');
      return;
    }
    setNeedsReauth(false);
    setReauthRetried(true);
    await regenerate();
  };

  return (
    <div className="rounded-xl border border-amber-500/25 bg-slate-900/60 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
        <KeyRound className="h-4 w-4" /> API कुंजी (x-api-key)
      </div>
      {visibleKey ? (
        <>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-lg bg-slate-950/60 px-3 py-2 font-mono text-xs text-emerald-300">
              {visibleKey}
            </code>
            <button
              type="button"
              onClick={copy}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:border-amber-500 hover:text-amber-300"
              title="कॉपी करें"
              aria-label="कॉपी करें"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-amber-200/90">
            यह कुंजी केवल अभी दिखाई गई है — इसे सुरक्षित जगह रख लें। पृष्ठ छोड़ने पर
            यह फिर नहीं दिखेगी; तब केवल अंतिम 4 अंक दिखेंगे।
          </p>
        </>
      ) : apiKeyLast4 ? (
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-300">
            ••••••••{apiKeyLast4}
          </code>
          <span className="text-[11px] text-slate-500">masked — सुरक्षा हेतु</span>
        </div>
      ) : (
        <p className="text-xs text-slate-500">कोई API कुंजी नहीं मिली।</p>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-300" role="alert">
          {error}
        </p>
      )}

      {needsReauth && (
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void confirmReauth();
          }}
        >
          <label className="sr-only" htmlFor="api-key-reauth-password">
            खाता पासवर्ड (पुनः प्रमाणीकरण)
          </label>
          <input
            id="api-key-reauth-password"
            type="password"
            value={reauthPassword}
            onChange={(e) => setReauthPassword(e.target.value)}
            required
            aria-label="खाता पासवर्ड (पुनः प्रमाणीकरण)"
            placeholder="खाता पासवर्ड (पुनः प्रमाणीकरण)"
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
            autoComplete="current-password"
          />
          <button
            type="submit"
            disabled={busy || !reauthPassword}
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 disabled:opacity-50"
          >
            {busy ? 'जाँच हो रही है…' : 'प्रमाणित करें व कुंजी बनाएँ'}
          </button>
        </form>
      )}

      <button
        type="button"
        onClick={() => void regenerate()}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-500 hover:text-amber-300 disabled:opacity-50"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
        {busy ? 'नई कुंजी बन रही है…' : apiKeyLast4 || visibleKey ? 'नई कुंजी बनाएँ (पुरानी अमान्य हो जाएगी)' : 'कुंजी बनाएँ'}
      </button>

      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
        इस कुंजी को <code className="text-slate-400">x-api-key</code> header में भेजकर किसी भी
        सर्वर/ऐप से गणना API बुलाई जा सकती है। कुंजी गोपनीय रखें — नई कुंजी बनाने पर
        पुरानी कुंजी तुरंत बंद हो जाती है।
      </p>
    </div>
  );
}
