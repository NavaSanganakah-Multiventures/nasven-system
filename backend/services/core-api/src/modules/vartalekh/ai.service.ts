/**
 * NASVEN VartaLekh AI & integration handles.
 *
 * AI reuse decision: the core orchestrator (modules/ai) is called as a
 * service here — never through its org-RBAC-gated HTTP routes. Its
 * deterministic fallback returns placeholder text, which is NOT article
 * content, so generation only proceeds when a real provider reports
 * AVAILABLE and the result did not come from 'deterministic'. Otherwise
 * callers get an honest 501 AI_NOT_AVAILABLE — never fabricated content.
 */

import { db } from '../../core/db/pool';
import { aiOrchestrator } from '../ai/ai.orchestrator';
import { VartalekhService, type ServiceResult } from './service';
import { VartalekhProfileService } from './profile.service';
import { integrationAuthorError, isUuidLike, isValidPostStatus, parseJsonObject, slugify } from './utils';
import { broadcastVartalekhRealtime } from './realtime';

export type AiOutcome<T> = { ok: true; data: T } | { ok: false; reason: 'unavailable' | 'invalid' };

export interface GeneratedArticle {
  title: string;
  category: string;
  slug: string;
  content: string;
}

const ARTICLE_SYSTEM =
  'You are a professional content generation assistant. Write high-quality, engaging, and structured content based on the user prompt. Output only the requested JSON content.';

export class VartalekhAiService {
  private static async hasRealProvider(): Promise<boolean> {
    try {
      const caps = await aiOrchestrator.getCapabilities();
      return caps.some((c) => c.state === 'AVAILABLE' && c.provider !== 'deterministic');
    } catch {
      return false;
    }
  }

  private static async generateJson(prompt: string): Promise<AiOutcome<Record<string, unknown>>> {
    if (!(await VartalekhAiService.hasRealProvider())) return { ok: false, reason: 'unavailable' };
    let text: string;
    let provider: string;
    try {
      // 2048 tokens: the orchestrator default (1024) truncates a 1500-2000
      // char Hindi article + JSON envelope, which then fails JSON parsing.
      const result = await aiOrchestrator.generateText({ prompt, systemInstruction: ARTICLE_SYSTEM, maxTokens: 2048 });
      text = result.text;
      provider = result.provider;
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (provider === 'deterministic' || !text) return { ok: false, reason: 'unavailable' };
    const parsed = parseJsonObject(text);
    if (parsed) return { ok: true, data: parsed };
    // One repair attempt: models often wrap/truncate JSON (prose preambles,
    // unescaped quotes). Ask once for a strict-JSON conversion of the
    // previous output instead of failing the whole generation on first pass.
    try {
      const repair = await aiOrchestrator.generateText({
        prompt: `Convert the following text into a single valid JSON object with the same keys. Output ONLY the JSON, no explanations.\n\n${text.slice(0, 6000)}`,
        systemInstruction: ARTICLE_SYSTEM,
        maxTokens: 4096,
      });
      if (repair.provider !== 'deterministic' && repair.text) {
        const reparsed = parseJsonObject(repair.text);
        if (reparsed) return { ok: true, data: reparsed };
      }
    } catch {
      /* repair is best-effort; fall through to honest invalid */
    }
    return { ok: false, reason: 'invalid' };
  }

  /** POST /ai/generate — source shape {title, category, slug, content}. */
  static async generateArticle(prompt: string): Promise<AiOutcome<GeneratedArticle>> {
    const structuredPrompt = `You are a professional Hindi editorial assistant for "VartaLekh".
Write a deep, insightful, and high-quality article in pure Hindi (Devanagari) on the topic: "${prompt}".

Guidelines:
- Content MUST be at least 1500-2000 characters long.
- Use professional, clear, and engaging Hindi (Editor-grade).
- Structure with H2 and H3 headings for readability.
- Return result in the following JSON schema:
{
  "title": "A compelling Hindi title",
  "category": "A logical category name",
  "slug": "An SEO-friendly English transliterated slug (e.g., 'aayurved-ke-labh')",
  "content": "Full article in high-quality HTML format"
}`;
    const res = await VartalekhAiService.generateJson(structuredPrompt);
    if (!res.ok) return res;
    const title = typeof res.data.title === 'string' ? res.data.title.trim() : '';
    const content = typeof res.data.content === 'string' ? res.data.content.trim() : '';
    if (!title || !content) return { ok: false, reason: 'invalid' };
    return {
      ok: true,
      data: {
        title,
        category: typeof res.data.category === 'string' ? res.data.category : '',
        slug: slugify(typeof res.data.slug === 'string' && res.data.slug ? res.data.slug : title),
        content,
      },
    };
  }

  /** POST /ai/optimize — source shapes for type 'seo' and 'faqs'. */
  static async optimize(input: {
    title?: string;
    content: string;
    type: 'seo' | 'faqs';
  }): Promise<AiOutcome<Record<string, unknown>>> {
    const prompt =
      input.type === 'seo'
        ? `Analyze the following article for SEO. Provide an SEO score (0-100), an optimized meta title, a meta description, and 5 focus keywords.
Output ONLY a JSON object with keys: 'score', 'metaTitle', 'metaDescription', 'keywords'.

Article Title: ${input.title || 'Untitled'}
Article Content: ${input.content.substring(0, 3000)}`
        : `Based on the following article content, generate 3-5 frequently asked questions (FAQs) with clear, concise answers.
Output ONLY a JSON object with a single key 'faqs' which is an array of objects with 'question' and 'answer' keys.

Article Content: ${input.content.substring(0, 3000)}`;
    const res = await VartalekhAiService.generateJson(prompt);
    if (!res.ok) return res;
    if (input.type === 'seo') {
      const scoreRaw = Number(res.data.score);
      const score = Number.isFinite(scoreRaw) ? Math.min(100, Math.max(0, Math.round(scoreRaw))) : 0;
      const keywordsRaw = res.data.keywords;
      return {
        ok: true,
        data: {
          score,
          metaTitle: typeof res.data.metaTitle === 'string' ? res.data.metaTitle : '',
          metaDescription: typeof res.data.metaDescription === 'string' ? res.data.metaDescription : '',
          keywords: Array.isArray(keywordsRaw) ? keywordsRaw.join(', ') : String(keywordsRaw ?? ''),
        },
      };
    }
    const rawFaqs = Array.isArray(res.data.faqs) ? res.data.faqs : [];
    const faqs = rawFaqs
      .filter((f): f is Record<string, unknown> => typeof f === 'object' && f !== null)
      .map((f) => ({
        question: typeof f.question === 'string' ? f.question : '',
        answer: typeof f.answer === 'string' ? f.answer : '',
      }))
      .filter((f) => f.question && f.answer);
    return { ok: true, data: { faqs } };
  }

  /**
   * Cross-post integration publish (x-integration-key gated in controller).
   * author_id must be an existing central user UUID. Status is Published
   * immediately: the source published Admin/Editor authors at once, and a
   * verified central author holding the integration key is the trusted
   * equivalent in this rebuild (noted as a deviation in the handover).
   */
  static async publishFromIntegration(input: {
    title?: string;
    content?: string;
    category_slug?: string;
    author_id?: string;
    cover_image_url?: string | null;
    slug?: string;
    status?: string;
  }): Promise<ServiceResult<{ id: string; slug: string }>> {
    if (!input.title || !input.content || !input.author_id) {
      return { ok: false, status: 400, message: 'title, content and author_id are required' };
    }
    if (!isUuidLike(input.author_id)) {
      return { ok: false, status: 400, message: integrationAuthorError(input.author_id, false) || 'Invalid author_id' };
    }
    const authorRes = await db.query('SELECT id FROM users WHERE id = $1', [input.author_id]);
    const authorError = integrationAuthorError(input.author_id, authorRes.rows.length > 0);
    if (authorError) return { ok: false, status: 400, message: authorError };
    // Explicit-but-invalid status is a caller bug -> 400 (P0-4). Silently
    // publishing on a typo'd status was the audit finding; absent status
    // keeps the documented immediate-Published integration contract.
    // Validated BEFORE ensureProfile so a rejected request writes nothing.
    if (input.status !== undefined && !isValidPostStatus(input.status)) {
      return { ok: false, status: 400, message: 'Invalid status value' };
    }
    // Same onboarding ensure as controller create: imported author may
    // have no vartalekh profile row yet (username NULL is fine).
    await VartalekhProfileService.ensureProfile(input.author_id);
    const requestedStatus = input.status ?? 'Published';
    const created = await VartalekhService.createPost(
      input.author_id,
      {
        title: input.title, slug: input.slug, content: input.content,
        category_slug: input.category_slug || undefined,
        cover_image_url: input.cover_image_url ?? null, status: requestedStatus,
      },
      true
    );
    if (!created.ok || !created.data) {
      return { ok: false, status: created.status ?? 400, message: created.message || 'Could not publish post' };
    }
    // Audit + realtime parity with the dashboard create path (P0-4/P0-12):
    // integration publishes must be visible to admin dashboards immediately.
    await VartalekhService.logSystem('info', 'vartalekh.posts', `post.created:${String(created.data.id)}`);
    broadcastVartalekhRealtime({ type: 'post.created', postId: String(created.data.id), status: String(created.data.status) });
    return { ok: true, data: { id: String(created.data.id), slug: String(created.data.slug) } };
  }
}
