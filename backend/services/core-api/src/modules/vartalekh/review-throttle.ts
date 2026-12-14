/**
 * NASVEN VartaLekh AI auto-review throttle decision (pure, unit-tested).
 *
 * Autosave bursts must not spawn one AI call per keystroke, but a request
 * that arrives inside the window must be DEFERRED (coalesced into one
 * trailing review of the latest version), never dropped: dropping it left a
 * resubmitted post sitting in 'Pending Review' with no AI pass at all.
 */

export const POST_REVIEW_THROTTLE_MS = 60_000;

export type ReviewPlan = 'run' | 'defer';

export function planPostReview(
  nowMs: number,
  lastRunMs: number,
  windowMs: number = POST_REVIEW_THROTTLE_MS
): ReviewPlan {
  if (!lastRunMs) return 'run'; // never reviewed in this process yet
  return nowMs - lastRunMs < windowMs ? 'defer' : 'run';
}
