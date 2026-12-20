import Link from 'next/link';
import { Star, BadgeCheck, Languages, Clock } from 'lucide-react';
import type { Astrologer } from '@/lib/types';

export function AstrologerCard({ astrologer }: { astrologer: Astrologer }) {
  const fee = astrologer.min_fee_paise !== null ? Math.round(astrologer.min_fee_paise / 100) : null;
  // Devanagari block (U+0900-U+097F: consonants, matras, anusvara...) +
  // Latin letters, nothing else. One unambiguous class (the old class had
  // overlapping ranges and अ-ह twice, which CodeQL flags).
  const initials = astrologer.display_name.replace(/[^ऀ-ॿA-Za-z]/g, '').slice(0, 2) || 'ज';

  return (
    <Link href={`/astrologers/${astrologer.id}`} className="trust-card block p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-pressed text-2xl font-bold text-accent-contrast">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-lg font-bold text-[var(--text)]">{astrologer.display_name}</h3>
            {astrologer.kyc_status === 'VERIFIED' && (
              <span className="badge-verified"><BadgeCheck className="h-3 w-3" /> Verified</span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {astrologer.experience_years} वर्ष</span>
            <span className="inline-flex items-center gap-1"><Languages className="h-3.5 w-3.5" /> {astrologer.languages.join(', ')}</span>
          </p>

          {astrologer.bio && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-muted)]">{astrologer.bio}</p>}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {astrologer.specialties.slice(0, 3).map((s) => (
              <span key={s} className="chip">{s}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
        <div>
          {astrologer.avg_rating ? (
            <span className="flex items-center gap-1 text-sm font-bold text-[var(--gold)]">
              <Star className="star-filled h-4 w-4" /> {astrologer.avg_rating}
              <span className="text-xs font-normal text-[var(--text-muted)]">({astrologer.review_count} समीक्षाएँ)</span>
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">नई प्रोफ़ाइल</span>
          )}
        </div>
        <div className="text-right">
          {fee !== null ? (
            <>
              <span className="text-sm font-bold text-[var(--accent)]">₹{fee.toLocaleString('en-IN')}</span>
              <span className="text-xs text-[var(--text-muted)]"> से शुरू</span>
            </>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">शुल्क जल्दी</span>
          )}
        </div>
      </div>
    </Link>
  );
}
