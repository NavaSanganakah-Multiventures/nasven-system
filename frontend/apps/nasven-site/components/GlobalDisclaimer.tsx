import { GLOBAL_FOOTER_DISCLAIMER } from '@/lib/disclaimers';

/**
 * Shared global compliance disclaimer block (handbook §5.1).
 * Safe for both client footers and standalone server-rendered pages.
 */
export function GlobalDisclaimer({ className = '' }: { className?: string }) {
  return (
    <p
      id="global-disclaimer"
      className={`text-[11px] leading-relaxed text-slate-500 ${className}`.trim()}
    >
      {GLOBAL_FOOTER_DISCLAIMER}
    </p>
  );
}
