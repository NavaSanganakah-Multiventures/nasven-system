import { RESEARCH_OUTPUT_NOTICE } from '@/lib/disclaimers';

/**
 * Mandatory computational research output notice (handbook §5.2).
 * Render directly beneath each calculation result.
 */
export default function ResearchOutputNotice({
  id,
  className = 'mt-8',
}: {
  id?: string;
  className?: string;
}) {
  return (
    <p
      id={id}
      data-compliance-notice="research-output"
      className={`rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-[11px] leading-relaxed text-slate-500 ${className}`.trim()}
    >
      {RESEARCH_OUTPUT_NOTICE}
    </p>
  );
}
