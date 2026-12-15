/**
 * NASVEN VartaLekh AI auto-review policy (pure, unit-tested).
 *
 * Two decisions live here so the service stays a thin I/O shell:
 *  1. Throttle: autosave bursts must not spawn one AI call per keystroke, but
 *     a request inside the window must be DEFERRED (coalesced into one
 *     trailing review of the latest version), never dropped — dropping it
 *     left a resubmitted post sitting in 'Pending Review' with no AI pass.
 *  2. Failure routing: a provider outage or an unparseable answer is not the
 *     author's fault, so the post stays in the human queue. Only a real
 *     provider that actually flagged the content sends it back to the author
 *     as 'Needs Clarification'.
 */

export const REVIEW_THROTTLE_MS = 60_000;

export type ReviewPlan = 'run' | 'defer';

export function planReview(
  nowMs: number,
  lastRunMs: number,
  windowMs: number = REVIEW_THROTTLE_MS
): ReviewPlan {
  if (!lastRunMs) return 'run'; // never reviewed in this process yet
  return nowMs - lastRunMs < windowMs ? 'defer' : 'run';
}

/** Provider/parse failures: the AI never really judged the content. */
const PROVIDER_FAILURE_REASONS = new Set(['ai_unavailable', 'ai_error', 'ai_unparseable']);

export function isProviderFailure(reason: string): boolean {
  return PROVIDER_FAILURE_REASONS.has(reason);
}

/** True only when a real provider flagged the content itself. */
export function needsAuthorFix(outcome: { verdict: string; reason: string }): boolean {
  return outcome.verdict !== 'approve' && !isProviderFailure(outcome.reason);
}

/**
 * AI-queue gates. A regular author's submission that resolves to
 * 'Pending Review' always gets an AI pass — the frontend actually sends
 * the literal 'Pending Review', so a gate that demanded 'Published' meant
 * the review never ran and the post sat in the queue forever. A
 * superadmin choosing Pending Review is the reviewer themselves.
 */
export function shouldAutoReviewOnCreate(resolvedStatus: string, isSuperAdmin: boolean): boolean {
  return resolvedStatus === 'Pending Review' && !isSuperAdmin;
}

export function shouldAutoReviewOnUpdate(
  nextStatus: string | null | undefined,
  currentStatus: string,
  isSuperAdmin: boolean
): boolean {
  // Edits to a live post are captured as pending versions, not as status
  // changes, so 'Published' must never re-enter this queue.
  return nextStatus === 'Pending Review' && !isSuperAdmin && currentStatus !== 'Published';
}
