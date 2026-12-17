'use client';

import { useState } from 'react';
import { Star, Pencil } from 'lucide-react';
import { submitAstrologerReview } from '@/lib/astrologers';

/**
 * Star-rating form shown under a COMPLETED appointment. The backend upserts
 * (one review per appointment), so re-submitting simply edits the review.
 */
export default function ReviewForm({ appointmentId }: { appointmentId: string }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError('कृपया 1 से 5 तारे चुनें।');
      return;
    }
    setSubmitting(true);
    setError('');
    const res = await submitAstrologerReview({
      appointmentId,
      rating,
      comment: comment.trim() || undefined,
    });
    setSubmitting(false);
    if (res.success) {
      setSaved(true);
      setError('');
    } else {
      setError(res.error?.message || 'समीक्षा सहेजी नहीं जा सकी।');
    }
  };

  if (saved) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-300">
        <span>आपकी समीक्षा सहेज गई — धन्यवाद! 🙏</span>
        <button
          type="button"
          onClick={() => setSaved(false)}
          className="inline-flex items-center gap-1 font-semibold text-emerald-200 underline"
        >
          <Pencil className="h-3 w-3" /> संपादित करें
        </button>
      </div>
    );
  }

  return (
    <form action="#" onSubmit={onSubmit} className="space-y-2 rounded-lg border border-slate-700 bg-slate-950/60 p-3">
      <div className="flex items-center gap-1" role="radiogroup" aria-label="रेटिंग चुनें">
        {[1, 2, 3, 4, 5].map((value) => {
          const active = value <= (hovered || rating);
          return (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              onMouseEnter={() => setHovered(value)}
              onMouseLeave={() => setHovered(0)}
              className="p-0.5"
              aria-label={`${value} तारा`}
            >
              <Star
                className={`h-5 w-5 transition ${
                  active ? 'fill-amber-400 text-amber-400' : 'text-slate-600 hover:text-amber-300'
                }`}
              />
            </button>
          );
        })}
        <span className="ml-1 text-[11px] text-slate-400">अपना अनुभव रेट करें</span>
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={1000}
        placeholder="ज्योतिषी से आपके सत्र का अनुभव (वैकल्पिक)…"
        className="min-h-16 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-slate-100 outline-none focus:border-amber-500"
      />
      {error && <p className="text-[11px] text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-[11px] font-bold text-accent-contrast hover:bg-amber-400 disabled:opacity-50"
      >
        {submitting ? 'सहेजा जा रहा है…' : 'समीक्षा भेजें'}
      </button>
    </form>
  );
}
