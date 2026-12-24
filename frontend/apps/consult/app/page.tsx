'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, RefreshCw, Sparkles } from 'lucide-react';
import { AstrologerCard } from '@/components/AstrologerCard';
import { listAstrologers } from '@/lib/astrologers';
import type { Astrologer } from '@/lib/types';

const SPECIALTIES: Array<{ value: string; label: string }> = [
  { value: 'Vivah', label: 'विवाह एवं मिलान' },
  { value: 'Prem', label: 'प्रेम एवं संबंध' },
  { value: 'Career', label: 'करियर' },
  { value: 'Business', label: 'व्यवसाय' },
  { value: 'Health', label: 'स्वास्थ्य' },
  { value: 'Vastu', label: 'वास्तु व गृह' },
  { value: 'Muhurat', label: 'मुहूर्त' },
];
const LANGUAGES = [
  { value: '', label: 'सभी भाषाएँ' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'en', label: 'English' },
  { value: 'sa', label: 'संस्कृत' },
];
const FEES = [
  { value: 0, label: 'सभी शुल्क' },
  { value: 30000, label: '₹300 तक' },
  { value: 50000, label: '₹500 तक' },
  { value: 100000, label: '₹1,000 तक' },
];

export default function DiscoveryPage() {
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [specialty, setSpecialty] = useState('');
  const [language, setLanguage] = useState('');
  const [maxFeePaise, setMaxFeePaise] = useState(0);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const hasActiveFilters = Boolean(specialty || language || maxFeePaise > 0 || appliedQuery);

  // A response belongs to the exact filter/refresh request that started it.
  // Derive loading from that identity rather than synchronously setting state in an effect.
  const request = useMemo(() => ({
    params: {
      specialty,
      language,
      maxFeePaise,
      q: appliedQuery,
      limit: 24,
    },
    refreshRevision,
  }), [specialty, language, maxFeePaise, appliedQuery, refreshRevision]);
  const [result, setResult] = useState<{
    request: typeof request;
    items: Astrologer[];
    error: string;
  } | null>(null);
  const current = result?.request === request ? result : null;
  const loading = current === null;
  const items = current?.items ?? [];
  const error = current?.error ?? '';

  useEffect(() => {
    let active = true;
    const fallbackError = 'ज्योतिषियों की सूची लोड नहीं हो सकी।';
    void (async () => {
      try {
        const res = await listAstrologers(request.params);
        if (!active) return;
        if (res.success && res.data?.astrologers) {
          setResult({ request, items: res.data.astrologers, error: '' });
        } else {
          setResult({ request, items: [], error: res.error?.message || fallbackError });
        }
      } catch {
        // Intentionally keep unexpected transport failures generic in the UI;
        // do not expose or log raw rejection details from a directory request.
        if (active) setResult({ request, items: [], error: fallbackError });
      }
    })();
    return () => { active = false; };
  }, [request]);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16">
      {/* Hero */}
      <section className="pt-12 pb-8 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs text-orange-700">
          <Sparkles className="h-3.5 w-3.5" /> सत्यापित वैदिक ज्योतिषी — NASVEN Consult
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text)] sm:text-4xl">
          अपना ज्योतिषी चुनें
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-muted)]">
          अनुभव, विशेषज्ञता और भाषा देखकर विश्वास के साथ परामर्श बुक करें।
          हर ज्योतिषी की प्रोफ़ाइल, सेवाएँ और समय-स्लॉट पूरी तरह पारदर्शी हैं।
        </p>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-[var(--border)] bg-surface p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <input
              className="input-field"
              aria-label="ज्योतिषी खोजें"
              placeholder="नाम या विषय खोजें…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && setAppliedQuery(query.trim())}
            />
          </div>
          <select
            className="input-field"
            aria-label="भाषा"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <select
            className="input-field"
            aria-label="अधिकतम शुल्क"
            value={maxFeePaise}
            onChange={(e) => setMaxFeePaise(Number(e.target.value))}
          >
            {FEES.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!specialty}
            onClick={() => setSpecialty('')}
            className={`chip ${!specialty ? 'chip-active' : ''}`}
          >
            सभी विशेषज्ञताएँ
          </button>
          {SPECIALTIES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={specialty === s.value}
              onClick={() => setSpecialty(s.value)}
              className={`chip ${specialty === s.value ? 'chip-active' : ''}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      {/* Count + refresh */}
      <div className="mt-6 flex items-center justify-between">
        <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-[var(--text-muted)]">
          {loading ? 'ज्योतिषी खोजे जा रहे हैं…' : error ? '' : `${items.length} ज्योतिषी उपलब्ध`}
        </p>
        <button
          type="button"
          onClick={() => setRefreshRevision((revision) => revision + 1)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[var(--accent)]"
        >
          <RefreshCw className="h-3.5 w-3.5" /> रीफ्रेश
        </button>
      </div>

      {/* Error */}
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}

      {/* Empty */}
      {!loading && items.length === 0 && !error && (
        hasActiveFilters ? (
          <div className="mt-8 rounded-2xl border border-[var(--border)] bg-surface p-10 text-center">
            <Search className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              इस फ़िल्टर से कोई ज्योतिषी नहीं मिला। फ़िल्टर हटाकर दोबारा देखें।
            </p>
            <button
              type="button"
              onClick={() => { setSpecialty(''); setLanguage(''); setMaxFeePaise(0); setAppliedQuery(''); setQuery(''); }}
              className="btn-outline mt-4"
            >
              फ़िल्टर हटाएँ
            </button>
          </div>
        ) : (
          <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--border)] bg-surface text-center">
            <div className="bg-gradient-to-br from-accent-soft to-surface px-6 py-10">
              <span className="text-5xl">🕉️</span>
              <h2 className="mt-4 text-xl font-extrabold text-[var(--text)]">नए ज्योतिषी जुड़ रहे हैं</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                हमारे पहले सत्यापित ज्योतिषियों की KYC जाँच चल रही है। जल्द ही यहाँ अनुभवी
                ज्योतिषी आपके प्रश्नों के उत्तर देंगे।
              </p>
            </div>
            <div className="border-t border-[var(--border)] px-6 py-5">
              <p className="text-sm font-semibold text-[var(--text)]">क्या आप ज्योतिषी हैं?</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                अपनी प्रोफ़ाइल बनाएँ, सेवाएँ जोड़ें और यजमानों से जुड़ें — पहले 100 ज्योतिषियों के लिए
                शून्य कमीशन।
              </p>
              <a href="/portal" className="btn-primary mt-4 inline-block">
                ज्योतिषी के रूप में जुड़ें →
              </a>
            </div>
          </div>
        )
      )}

      {/* Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <AstrologerCard key={a.id} astrologer={a} />
        ))}
      </div>

      {/* Footer SEO text */}
      <section className="mt-14 rounded-2xl bg-orange-50 p-6 text-center">
        <h2 className="text-lg font-bold text-[var(--text)]">ऑनलाइन ज्योतिषी से बात करें</h2>
        <p className="mx-auto mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
          NASVEN Consult पर हर ज्योतिषी KYC-verified है। कुंडली, विवाह मिलान, करियर, संतान,
          वास्तु या मुहूर्त — किसी भी विषय पर फ़ोन, वीडियो या प्रत्यक्ष भेंट में परामर्श बुक करें।
          अपनी कुंडली की गहरी व्याख्या के लिए{' '}
          <a href="https://astrology.nasven.com" className="font-semibold text-[var(--accent)] underline">
            NASVEN Jyotish
          </a>{' '}
          पर निःशुल्क गणनाएँ भी देखें।
        </p>
      </section>
    </main>
  );
}
