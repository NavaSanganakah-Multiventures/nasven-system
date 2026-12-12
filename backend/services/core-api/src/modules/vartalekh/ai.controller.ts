/**
 * NASVEN VartaLekh AI + integration controller.
 * AI endpoints are honest: without a real configured provider they return
 * 501 {error:'AI_NOT_AVAILABLE'} instead of fabricated content. Image
 * generation has no core-api endpoint yet — 501 AI_IMAGE_NOT_AVAILABLE
 * (the frontend is expected to handle that case, per contract).
 */

import { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { env } from '../../core/config/env';
import { VartalekhAiService } from './ai.service';
import { verifyIntegrationKey } from './utils';

const fail = (c: Context, status: number, message: string) =>
  c.json({ error: message }, status as ContentfulStatusCode);

export class VartalekhAiController {
  static async generate(c: Context) {
    const body = await c.req.json().catch(() => null);
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) return fail(c, 400, 'Missing prompt');
    const outcome = await VartalekhAiService.generateArticle(prompt);
    if (!outcome.ok) {
      return outcome.reason === 'unavailable'
        ? fail(c, 501, 'AI_NOT_AVAILABLE')
        : fail(c, 502, 'AI_GENERATION_FAILED');
    }
    return c.json(outcome.data);
  }

  static async optimize(c: Context) {
    const body = await c.req.json().catch(() => null);
    if (!body?.content) return fail(c, 400, 'Content is required');
    if (body.type !== 'seo' && body.type !== 'faqs') return fail(c, 400, 'Invalid type requested');
    const outcome = await VartalekhAiService.optimize({
      title: body.title ? String(body.title) : undefined,
      content: String(body.content),
      type: body.type,
    });
    if (!outcome.ok) {
      return outcome.reason === 'unavailable'
        ? fail(c, 501, 'AI_NOT_AVAILABLE')
        : fail(c, 502, 'AI_GENERATION_FAILED');
    }
    return c.json(outcome.data);
  }

  static async imageGenerate(c: Context) {
    const body = await c.req.json().catch(() => null);
    if (!body?.prompt) return fail(c, 400, 'Prompt is required');
    return fail(c, 501, 'AI_IMAGE_NOT_AVAILABLE');
  }

  /**
   * POST /integrations/publish — x-integration-key vs the
   * VARTALEKH_INTEGRATION_KEY env secret (env.ts getter; empty = disabled,
   * fail-closed). Compared in constant time via CryptoEngine.safeSecretEqual;
   * the secret is never logged.
   */
  static async publishIntegration(c: Context) {
    const provided = c.req.header('x-integration-key');
    const expected = env.VARTALEKH_INTEGRATION_KEY;
    if (!verifyIntegrationKey(provided, expected)) {
      return fail(c, 401, 'Unauthorized integration request');
    }
    const body = await c.req.json().catch(() => null);
    if (!body) return fail(c, 400, 'Invalid JSON payload');
    const result = await VartalekhAiService.publishFromIntegration({
      title: body.title,
      content: body.content,
      category_slug: body.category_slug,
      author_id: body.author_id,
      cover_image_url: body.cover_image_url ?? null,
      slug: body.slug,
      status: body.status,
    });
    if (!result.ok || !result.data) {
      return fail(c, result.status ?? 400, result.message || 'Could not publish post');
    }
    return c.json({ message: 'Post imported', id: result.data.id, slug: result.data.slug }, 201);
  }
}
