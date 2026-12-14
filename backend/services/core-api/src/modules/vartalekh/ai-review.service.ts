/**
 * NASVEN VartaLekh AI auto-review (owner direction 2026-12-13): the AI
 * reviews new submissions, published-post edits and reader comments
 * against a fixed rubric. Clean content is approved by the AI itself;
 * anything doubtful stays in the human (superadmin) review queue.
 *
 * Fail-safe by construction: no real provider, provider error, or
 * unparseable verdict ALL map to "review" (human queue) — the AI can only
 * approve with a real provider's explicit clean verdict. Every outcome is
 * audit-logged to vartalekh_system_logs (vartalekh.ai_review context).
 * Reviews run fire-and-forget after the write already succeeded, so an
 * AI outage can never block or fail the author's own request.
 */

import { db } from '../../core/db/pool';
import { aiOrchestrator } from '../ai/ai.orchestrator';
import { VartalekhService } from './service';
import { reviewPendingPost } from './pending-review.service';
import { sanitizePlainText } from './sanitize';
import { parseJsonObject } from './utils';
import { broadcastVartalekhRealtime } from './realtime';
import { planPostReview, POST_REVIEW_THROTTLE_MS } from './review-throttle';

export type AiReviewKind = 'post' | 'comment' | 'pending_edit';
export type AiReviewVerdict = 'approve' | 'review';

export interface AiReviewOutcome {
  verdict: AiReviewVerdict;
  reason: string;
  provider: string | null;
}

const RUBRIC = `You are a strict content moderator for a Hindi publishing platform.
Approve ONLY when the content is clean on ALL of these checks:
- no spam, advertising, or promotional links
- no abusive, hateful, or harassing language
- no sexual or explicit content
- no instructions facilitating wrongdoing, violence, or self-harm
- no personal data (phone numbers, email addresses, postal addresses)
- coherent, readable text (not gibberish or keyword stuffing)
If ANY check fails, or you are in ANY doubt, verdict must be "review".
Output ONLY a JSON object: {"verdict":"approve"|"review","reason":"short reason"}`;

export async function reviewContentWithAi(input: {
  kind: AiReviewKind;
  title?: string | null;
  text: string;
}): Promise<AiReviewOutcome> {
  try {
    const result = await aiOrchestrator.generateText({
      prompt: `${RUBRIC}\n\nContent type: ${input.kind}\nTitle: ${input.title ?? ''}\n---\n${input.text.slice(0, 6000)}`,
      systemInstruction: 'You are a strict content moderation engine. Output only JSON.',
      maxTokens: 512,
    });
    if (result.provider === 'deterministic' || !result.text) {
      return { verdict: 'review', reason: 'ai_unavailable', provider: result.provider ?? null };
    }
    const parsed = parseJsonObject(result.text);
    if (!parsed || (parsed.verdict !== 'approve' && parsed.verdict !== 'review')) {
      return { verdict: 'review', reason: 'ai_unparseable', provider: result.provider };
    }
    return {
      verdict: parsed.verdict,
      reason: String(parsed.reason ?? '').slice(0, 200),
      provider: result.provider,
    };
  } catch {
    return { verdict: 'review', reason: 'ai_error', provider: null };
  }
}

/** Author-facing reason for a non-approve verdict (same wording everywhere). */
function friendlyReviewReason(outcome: AiReviewOutcome, fallback: string): string {
  return outcome.reason === 'ai_unavailable' || outcome.reason === 'ai_error'
    ? 'AI समीक्षा इस समय उपलब्ध नहीं है — कृपया बाद में पुनः भेजें'
    : outcome.reason || fallback;
}

async function logOutcome(kind: AiReviewKind, targetId: string, outcome: AiReviewOutcome): Promise<void> {
  await VartalekhService.logSystem(
    outcome.verdict === 'approve' ? 'info' : 'warn',
    'vartalekh.ai_review',
    `${kind}.${outcome.verdict}:${targetId}:${outcome.reason}`
  );
}

/**
 * Fire-and-forget: clean Pending Review submissions publish themselves;
 * flagged ones move to Needs Clarification with the AI reason recorded, so
 * the author sees exactly what to fix and resubmission re-triggers review.
 */
const postReviewThrottle = new Map<string, number>();
// A resubmission inside the throttle window used to be dropped outright,
// leaving the post stuck in 'Pending Review' with no AI pass (and no cron
// to catch it later). Coalesce instead: remember the latest version and run
// one trailing review when the window closes.
const deferredPostReviews = new Map<string, { title: string; contentHtml: string; expectedUpdatedAt?: string }>();
const deferredPostReviewTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function schedulePostAutoReview(
  postId: string,
  title: string,
  contentHtml: string,
  expectedUpdatedAt?: string
): void {
  // Autosave bursts must not spawn an AI call per keystroke-debounce.
  const now = Date.now();
  const last = postReviewThrottle.get(postId) ?? 0;
  if (planPostReview(now, last) === 'defer') {
    const wait = Math.max(0, last + POST_REVIEW_THROTTLE_MS - now);
    deferredPostReviews.set(postId, { title, contentHtml, expectedUpdatedAt });
    if (!deferredPostReviewTimers.has(postId)) {
      const timer = setTimeout(() => {
        deferredPostReviewTimers.delete(postId);
        const latest = deferredPostReviews.get(postId);
        deferredPostReviews.delete(postId);
        postReviewThrottle.delete(postId);
        if (latest) schedulePostAutoReview(postId, latest.title, latest.contentHtml, latest.expectedUpdatedAt);
      }, wait);
      // Never keep the process (or a test run) alive for a throttle timer.
      (timer as { unref?: () => void }).unref?.();
      deferredPostReviewTimers.set(postId, timer);
    }
    return;
  }
  if (postReviewThrottle.size > 10000) postReviewThrottle.clear();
  postReviewThrottle.set(postId, now);
  void (async () => {
    const outcome = await reviewContentWithAi({ kind: 'post', title, text: sanitizePlainText(contentHtml) });
    await logOutcome('post', postId, outcome);
    if (outcome.verdict !== 'approve') {
      const friendlyReason = friendlyReviewReason(outcome, 'AI review flagged this post');
      await db.query(
        `UPDATE vartalekh_posts
         SET status = 'Needs Clarification', ai_review_verdict = 'review',
             ai_review_reason = $2, ai_reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND status = 'Pending Review'`,
        [postId, friendlyReason]
      );
      return;
    }
    // Approve only the exact version reviewed (updated_at guard) and never
    // a scheduled post (its time belongs to the scheduled promotion path).
    const approveSql = `UPDATE vartalekh_posts
         SET status = 'Published', published_at = COALESCE(published_at, CURRENT_TIMESTAMP),
             ai_review_verdict = 'approve', ai_review_reason = NULL, ai_reviewed_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND status = 'Pending Review' AND scheduled_at IS NULL${
           expectedUpdatedAt ? ' AND updated_at = $2' : ''
         } RETURNING id`;
    const res = await db.query(approveSql, expectedUpdatedAt ? [postId, expectedUpdatedAt] : [postId]);
    if (res.rows.length) {
      broadcastVartalekhRealtime({ type: 'post.updated', postId, status: 'Published' });
    }
  })().catch(() => undefined);
}

/** Fire-and-forget: clean reader comments leave the moderation queue. */
export function scheduleCommentAutoReview(commentId: string, body: string): void {
  void (async () => {
    const outcome = await reviewContentWithAi({ kind: 'comment', text: body });
    await logOutcome('comment', commentId, outcome);
    if (outcome.verdict !== 'approve') return;
    await db.query(
      "UPDATE vartalekh_comments SET status = 'approved', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'pending'",
      [commentId]
    );
  })().catch(() => undefined);
}

const editReviewThrottle = new Map<string, number>();

/** Fire-and-forget (throttled 60s/post): clean pending edits swap themselves live. */
export function schedulePendingEditAutoReview(postId: string, expectedUpdatedAt?: unknown): void {
  const now = Date.now();
  if (now - (editReviewThrottle.get(postId) ?? 0) < 60_000) return;
  if (editReviewThrottle.size > 10000) editReviewThrottle.clear();
  editReviewThrottle.set(postId, now);
  void (async () => {
    const res = await db.query(
      'SELECT title, content, updated_at FROM vartalekh_post_pending_versions WHERE post_id = $1',
      [postId]
    );
    if (!res.rows.length) return;
    const pending = res.rows[0] as Record<string, unknown>;
    const seenAt = expectedUpdatedAt ?? pending.updated_at;
    const outcome = await reviewContentWithAi({
      kind: 'pending_edit',
      title: String(pending.title ?? ''),
      text: sanitizePlainText(String(pending.content ?? '')),
    });
    await logOutcome('pending_edit', postId, outcome);
    if (outcome.verdict !== 'approve') {
      // Flag the pending version itself so author/admin see the reason;
      // the live version stays untouched in the human queue.
      const friendlyReason = friendlyReviewReason(outcome, 'AI review flagged this edit');
      await db.query(
        'UPDATE vartalekh_post_pending_versions SET ai_review_verdict = $1, ai_review_reason = $2 WHERE post_id = $3',
        ['review', friendlyReason, postId]
      );
      return;
    }
    // Approves only if the pending version is still the one reviewed.
    await reviewPendingPost(postId, 'approve', seenAt);
  })().catch(() => undefined);
}
