/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI providers controller — /api/v1/cowork/ai-providers (JWT auth).
 * Responses never contain raw API keys (masked hint only).
 */

import { Context } from 'hono';
import * as svc from './cowork-ai-providers.service';
import { CoworkError } from './cowork.types';
import { recordUsage } from './cowork-usage.service';
import {
  body,
  fail,
  ok,
  optionalString,
  requiredString,
  userId,
} from './cowork-http';
import {
  AI_PROVIDER_DEFAULTS,
  AI_PROVIDER_LOCATION_RE,
  AiProvider,
  isAiProvider,
} from './cowork-ai';

function trueProvider(value: string, status: number): AiProvider {
  if (!isAiProvider(value)) {
    throw new CoworkError(status, status === 404 ? 'NOT_FOUND' : 'INVALID_INPUT', 'AI प्रदाता समर्थित नहीं है');
  }
  return value;
}

function optionalBool(b: Record<string, unknown>, key: string): boolean | undefined {
  if (b[key] === undefined) return undefined;
  if (typeof b[key] !== 'boolean') {
    throw new CoworkError(400, 'INVALID_INPUT', `${key} हाँ/नहीं होना चाहिए`);
  }
  return b[key] as boolean;
}

function commonFields(b: Record<string, unknown>) {
  const model = optionalString(b, 'model', 160) ?? '';
  // Absent (undefined) vs present-but-empty ('') must stay distinguishable:
  // absent keeps the saved value, explicit '' clears it (H14).
  const project = optionalString(b, 'project', 160);
  const location = optionalString(b, 'location', 80);
  const region = optionalString(b, 'region', 80);
  if (location && !AI_PROVIDER_LOCATION_RE.test(location)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'location अमान्य है');
  }
  if (region && !AI_PROVIDER_LOCATION_RE.test(region)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'region अमान्य है');
  }
  return { model, project, location, region };
}

function parseSave(b: Record<string, unknown>) {
  const provider = trueProvider(requiredString(b, 'provider', 40).toLowerCase(), 400);
  const apiKey = optionalString(b, 'apiKey', 512) ?? '';
  const fields = commonFields(b);
  if (provider === 'oracle' && !fields.model.trim()) {
    throw new CoworkError(400, 'INVALID_INPUT', 'Oracle Cloud AI के लिए मॉडल आवश्यक है');
  }
  return {
    provider,
    apiKey,
    ...fields,
    enabled: optionalBool(b, 'enabled'),
    isDefault: optionalBool(b, 'isDefault'),
  };
}

export class CoworkAiProvidersController {
  public static async listProviders(c: Context) {
    try {
      return ok(c, await svc.listProviders(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async saveProvider(c: Context) {
    try {
      const uid = userId(c);
      const input = parseSave(await body(c));
      const saved = await svc.upsertProvider(uid, input);
      await recordUsage({
        userId: uid,
        eventType: 'ai_provider_saved',
        metadata: { provider: input.provider, model: saved.model || AI_PROVIDER_DEFAULTS[input.provider] },
      });
      return ok(c, saved, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteProvider(c: Context) {
    try {
      const uid = userId(c);
      const provider = trueProvider((c.req.param('provider') ?? '').toLowerCase(), 404);
      await svc.deleteProvider(uid, provider);
      await recordUsage({
        userId: uid,
        eventType: 'ai_provider_deleted',
        metadata: { provider },
      });
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async testProvider(c: Context) {
    try {
      const uid = userId(c);
      const b = await body(c);
      const provider = trueProvider(requiredString(b, 'provider', 40).toLowerCase(), 400);
      const apiKey = optionalString(b, 'apiKey', 512) ?? '';
      const fields = commonFields(b);
      if (provider === 'oracle' && !fields.model.trim()) {
        // Saved row may carry the model; testProvider resolves/fails below.
        const saved = (await svc.listProviders(uid)).find((p) => p.provider === 'oracle');
        if (!saved?.model && !apiKey) {
          throw new CoworkError(400, 'INVALID_INPUT', 'Oracle Cloud AI के लिए मॉडल आवश्यक है');
        }
      }
      const result = await svc.testProvider(uid, { provider, apiKey, ...fields });
      await recordUsage({
        userId: uid,
        eventType: 'ai_provider_tested',
        metadata: { provider, ok: true },
      });
      return ok(c, { ok: true, ...result });
    } catch (e) {
      return fail(c, e);
    }
  }
}
