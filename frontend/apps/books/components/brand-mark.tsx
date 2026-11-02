import { cn } from '@/lib/utils';

export function BrandMark({
  className,
  size = 40,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={cn(
        'relative inline-grid shrink-0 place-items-center overflow-hidden rounded-xl border border-brass-400/25 bg-gradient-to-br from-brass-400/20 via-ink-850 to-ink-950 shadow-[0_8px_24px_-12px_rgba(226,182,100,0.55)]',
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" className="h-[62%] w-[62%]" fill="none">
        <path
          d="M7 6.5h13.5a4.5 4.5 0 0 1 4.5 4.5v14.5H11.5A4.5 4.5 0 0 1 7 21V6.5Z"
          stroke="url(#books-mark-gold)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M7 21a4.5 4.5 0 0 1 4.5-4.5H25"
          stroke="url(#books-mark-gold)"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M11.5 10.5h8M11.5 14h5.5"
          stroke="url(#books-mark-gold)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.85"
        />
        <path
          d="M21.5 9.5v5.5"
          stroke="url(#books-mark-gold)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.65"
        />
        <defs>
          <linearGradient id="books-mark-gold" x1="7" y1="6" x2="25" y2="26" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F8E6BD" />
            <stop offset="0.55" stopColor="#E2B664" />
            <stop offset="1" stopColor="#C9953F" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  );
}
