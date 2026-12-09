'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Sparkles, Star, Languages, Clock, Search, RefreshCw } from 'lucide-react';
import { listAstrologers, type Astrologer } from '@/lib/astrologers';

const SPECIALTIES = [
  'विवाह एवं मिलान',
  'करियर एवं व्यवसाय',
  'संतान एवं शिक्षा',
  'वास्तु एवं गृह',
  'मुहूर्त',
  'विदेश यात्रा',
];

const LANGUAGES = [
  { value: '', label: 'सभी भाषाएँ' },
  { value: 'hi', label: 'हिंदी' },
  { value: 'en', label: 'English' },
  { value: 'sa', label: 'संस्कृत' },
];

const FEE_FILTERS = [
  { value: 0, label: 'सभी शुल्क' },
  { value: 50000, label: '₹500 तक' },
  { value: 100000, label: '₹1,000 तक' },
  { value: 250000, label: '₹2,500 तक' },
];

function AstrologerCard({ astrologer }: { astrologer: Astrologer }) {
  const fee = astrologer.min_fee_paise !== null ? Math.round(astrologer.min_fee_paise / 100) : null;
  return (
    <Link
      href={`/astrologers/${astrologer.id}`}
      className="group flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/50 p-5 transition hover:border-amber-500/60 hover:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white group-hover:text-amber-300">
            {astrologer.display_name}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {astrologer.experience_years} वर्ष अनुभव
            </span>
            <span className="inline-flex items-center gap-1">
              <Languages className="h-3 w-3" /> {astrologer.languages.join(', ')}
            </span>
          </p>
        </div>
        {astrologer.avg_rating ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-1 text-xs font-bold text-amber-300">
            <Star className="h-3 w-3 fill-amber-300" /> {astrologer.avg_rating}
            <span className="font-normal text-amber-200/70">({astrologer.review_count})</span>
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-slate-800 px-2 py-1 text-[10px] text-slate-400">नया</span>
        )}
      </div>

      {astrologer.bio && (
        <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-slate-400">{astrologer.bio}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {astrologer.specialties.slice(0, 4).map((specialty) => (
          <span
            key={specialty}
            className="rounded-full border border-slate-700 bg-slate-950/60 px-2 py-0.5 text-[10px] text-slate-300"
          >
            {specialty}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
        <span className="text-slate-400">
          {fee !== null ? (
            <>
              शुरुआती शुल्क <strong className="text-amber-300">₹{fee.toLocaleString('en-IN')}</strong>
            </>
          ) : (
            'शुल्क जल्द उपलब्ध'
          )}
        </span>
        <span className="font-semibold text-amber-400 group-hover:text-amber-300">प्रोफ़ाइल देखें →</span>
      </div>
    </Link>
  );
}

export default function AstrologersPage() {
  return (
    <Suspense fallback={null}>
      <AstrologersContent />
    </Suspense>
  );
}

function AstrologersContent() {
  const searchParams = useSearchParams();
  const [items, setItems] = useState<Astrologer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Deep links like /astrologers?specialty=मुहूर्त pre-select that filter.
  const [specialty, setSpecialty] = useState(() => {
    const incoming = searchParams.get('specialty') || '';
    return SPECIALTIES.includes(incoming) ? incoming : '';
  });
  const [language, setLanguage] = useState('');
  const [maxFeePaise, setMaxFeePaise] = useState(0);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await listAstrologers({
      specialty: specialty || undefined,
      language: language || undefined,
      maxFeePaise: maxFeePaise || undefined,
      q: appliedQuery || undefined,
      limit: 24,
    });
    setLoading(false);
    if (res.success && res.data?.astrologers) {
      setItems(res.data.astrologers);
    } else {
      setError(res.error?.message || 'ज्योतिषियों की सूची लोड नहीं हो सकी। कृपया पुनः प्रयास करें।');
    }
  }, [specialty, language, maxFeePaise, appliedQuery]);

  useEffect(() => {
    let active = true;
    listAstrologers({
      specialty: specialty || undefined,
      language: language || undefined,
      maxFeePaise: maxFeePaise || undefined,
      q: appliedQuery || undefined,
      limit: 24,
    }).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data?.astrologers) {
        setItems(res.data.astrologers);
        setError('');
      } else {
        setError(res.error?.message || 'ज्योतिषियों की सूची लोड नहीं हो सकी। कृपया पुनः प्रयास करें।');
      }
    });
    return () => {
      active = false;
    };
  }, [specialty, language, maxFeePaise, appliedQuery]);

  const inputCls =
    'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-amber-500';

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <section className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-slate-950 p-6 sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> सत्यापित वैदिक ज्योतिषी
        </div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">अपना ज्योतिषी चुनें</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          अनुभव, विशेषज्ञता, भाषा और शुल्क देखकर अपनी सुविधा का ज्योतिषी चुनें। हर ज्योतिषी की
          प्रोफ़ाइल, सेवाएँ और उपलब्ध समय-स्लॉट पारदर्शी रूप से दिखाए जाते हैं।
        </p>
      </section>

      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block lg:col-span-2">
          <span className="mb-1 block text-[11px] text-slate-400">नाम या विषय खोजें</span>
          <div className="flex gap-2">
            <input
              className={inputCls}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setAppliedQuery(query.trim());
              }}
              placeholder="जैसे: विवाह, करियर…"
            />
            <button
              type="button"
              onClick={() => setAppliedQuery(query.trim())}
              className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-black hover:bg-amber-400"
              aria-label="खोजें"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">विशेषज्ञता</span>
          <select className={inputCls} value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
            <option value="">सभी विशेषज्ञताएँ</option>
            {SPECIALTIES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">भाषा</span>
          <select className={inputCls} value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] text-slate-400">अधिकतम शुल्क</span>
          <select
            className={inputCls}
            value={maxFeePaise}
            onChange={(e) => setMaxFeePaise(Number(e.target.value))}
          >
            {FEE_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
        </label>
      </section>

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">
          {loading ? 'ज्योतिषी खोजे जा रहे हैं…' : `${items.length} ज्योतिषी उपलब्ध`}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> रीफ्रेश
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-950/20 p-3 text-xs text-red-300">{error}</p>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-8 text-center">
          <p className="text-sm text-slate-300">इस फ़िल्टर से कोई ज्योतिषी नहीं मिला।</p>
          <button
            type="button"
            onClick={() => {
              setSpecialty('');
              setLanguage('');
              setMaxFeePaise(0);
              setQuery('');
              setAppliedQuery('');
            }}
            className="mt-3 rounded-lg border border-amber-500/40 px-4 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/10"
          >
            फ़िल्टर हटाएँ
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((astrologer) => (
          <AstrologerCard key={astrologer.id} astrologer={astrologer} />
        ))}
      </div>
    </main>
  );
}
