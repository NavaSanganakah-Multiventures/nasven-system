'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Star, Clock, Languages, Sparkles } from 'lucide-react';
import { fetchAstrologerDetail, type AstrologerDetail } from '@/lib/astrologers';
import ConsultBookingForm, { type AstrologerBookingPrefill } from '@/components/ConsultBookingForm';

export default function AstrologerDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === 'string' ? params.id : '';
  const [detail, setDetail] = useState<AstrologerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchAstrologerDetail(id).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.success && res.data) {
        setDetail(res.data);
        setError('');
      } else {
        setError(res.error?.message || 'ज्योतिषी की प्रोफ़ाइल लोड नहीं हो सकी।');
      }
    });
    return () => {
      active = false;
    };
  }, [id]);

  const booking = useMemo<AstrologerBookingPrefill | undefined>(() => {
    if (!detail) return undefined;
    return {
      id: detail.astrologer.id,
      name: detail.astrologer.display_name,
      services: detail.services.map((svc) => ({
        id: svc.id,
        slug: svc.slug,
        title: svc.title,
        subtitle: svc.description,
        duration_minutes: svc.duration_minutes,
        fee_paise: svc.fee_paise,
        currency: svc.currency,
        product_code: svc.product_code,
        supported_modes: svc.supported_modes,
      })),
    };
  }, [detail]);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 text-center">
        <p className="text-sm text-slate-400">प्रोफ़ाइल लोड हो रही है…</p>
      </main>
    );
  }

  if (error || !detail) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 text-center">
        <Sparkles className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">प्रोफ़ाइल उपलब्ध नहीं है</h1>
        <p className="mt-2 text-sm text-slate-400">{error || 'यह ज्योतिषी अभी उपलब्ध नहीं है।'}</p>
        <Link
          href="/astrologers"
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-black"
        >
          <ArrowLeft className="h-4 w-4" /> सभी ज्योतिषी देखें
        </Link>
      </main>
    );
  }

  const { astrologer, services, reviews } = detail;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 space-y-8">
      <Link href="/astrologers" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300">
        <ArrowLeft className="h-3.5 w-3.5" /> सभी ज्योतिषी
      </Link>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">{astrologer.display_name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {astrologer.experience_years} वर्ष अनुभव
              </span>
              <span className="inline-flex items-center gap-1">
                <Languages className="h-3.5 w-3.5" /> {astrologer.languages.join(', ')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" /> सत्यापित (KYC Verified)
              </span>
            </p>
          </div>
          {astrologer.avg_rating ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1.5 text-sm font-bold text-amber-300">
              <Star className="h-4 w-4 fill-amber-300" /> {astrologer.avg_rating}
              <span className="text-xs font-normal text-amber-200/70">({astrologer.review_count} समीक्षाएँ)</span>
            </span>
          ) : (
            <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-400">नया ज्योतिषी</span>
          )}
        </div>

        {astrologer.bio && (
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">{astrologer.bio}</p>
        )}

        {astrologer.specialties.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {astrologer.specialties.map((specialty) => (
              <span
                key={specialty}
                className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] text-amber-300"
              >
                {specialty}
              </span>
            ))}
          </div>
        )}
      </section>

      {services.length === 0 ? (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-center">
          <p className="text-sm text-slate-300">इस ज्योतिषी की सेवाएँ अभी उपलब्ध नहीं हैं।</p>
          <p className="mt-1 text-xs text-slate-500">कृपया कुछ समय बाद पुनः देखें।</p>
        </section>
      ) : (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-white">परामर्श बुक करें</h2>
          <ConsultBookingForm astrologer={booking} />
        </section>
      )}

      {reviews.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">यजमानों के अनुभव</h2>
          {reviews.map((review) => (
            <article key={review.id} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <div className="flex items-center gap-1 text-amber-300">
                {Array.from({ length: review.rating }).map((_, index) => (
                  <Star key={index} className="h-3.5 w-3.5 fill-amber-300" />
                ))}
                <span className="ml-2 text-[11px] text-slate-500">
                  {new Date(review.created_at).toLocaleDateString('en-IN')}
                </span>
              </div>
              {review.comment && <p className="mt-2 text-sm text-slate-300">{review.comment}</p>}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
