/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI provider connection probe — fixed provider endpoints only
 * (no user-supplied URLs, no SSRF). Sends a 1-token ping with the given
 * credentials and reports success/failure without echoing the key.
 */

import { CoworkError } from './cowork.types';
import { integrations } from '../../core/config/env.integrations';
import { logger } from '../../core/observability/logger';
import {
  AI_PROVIDER_DEFAULTS,
  AI_PROVIDER_LOCATION_RE,
  AiProviderConfig,
  isAiProvider,
} from './cowork-ai';

const TIMEOUT_MS = 15_000;

export interface ProbeFailure {
  status: number;
  code: string;
  message: string;
}

/** Status-wise probe diagnosis (H2): invalid key, wrong model, quota and
 *  provider outage must not all collapse into "कुंजी और मॉडल जाँचें". */
export function probeFailureForStatus(httpStatus: number): ProbeFailure {
  if (httpStatus === 401) {
    return {
      status: 400,
      code: 'AI_PROVIDER_KEY_INVALID',
      message: `AI सेवा ने कुंजी स्वीकार नहीं की (HTTP ${httpStatus}) — API कुंजी जाँचकर फिर सहेजिए`,
    };
  }
  if (httpStatus === 403) {
    return { status: 400, code: 'AI_PROVIDER_ACCESS_DENIED',
      message: 'AI सेवा ने मॉडल का access अस्वीकार किया (HTTP 403) — प्रदाता की अनुमति या योजना जाँचिए' };
  }
  if (httpStatus === 404) {
    return {
      status: 400,
      code: 'AI_PROVIDER_MODEL_NOT_FOUND',
      message: 'इस नाम से मॉडल नहीं मिला (HTTP 404) — मॉडल का नाम जाँचिए',
    };
  }
  if (httpStatus === 429) {
    return {
      status: 429,
      code: 'AI_PROVIDER_QUOTA_OR_RATE_LIMIT',
      message: 'AI सेवा की सीमा/quota समाप्त है (HTTP 429) — थोड़ी देर बाद प्रयास कीजिए या योजना/कुंजी जाँचिए',
    };
  }
  if (httpStatus >= 500) {
    return {
      status: 502,
      code: 'AI_PROVIDER_UPSTREAM_DOWN',
      message: `AI सेवा उपलब्ध नहीं है (HTTP ${httpStatus}) — provider की ओर समस्या है, थोड़ी देर बाद फिर जाँचिए`,
    };
  }
  return {
    status: 400,
    code: 'AI_PROVIDER_TEST_FAILED',
    message: `AI सेवा ने अनुरोध अस्वीकार किया (HTTP ${httpStatus}) — कुंजी और मॉडल जाँचें`,
  };
}

/** Network/timer failures keep their real category: timeout is distinct
 *  from DNS/TLS/refused, and the cause name is left in server logs (H2). */
export function probeFailureForNetwork(err: unknown): ProbeFailure {
  const named = err as { name?: unknown; cause?: { name?: unknown } } | null;
  const isTimeout =
    named?.name === 'TimeoutError' ||
    named?.name === 'AbortError' ||
    named?.cause?.name === 'TimeoutError' || named?.cause?.name === 'AbortError';
  if (isTimeout) {
    return {
      status: 504,
      code: 'AI_PROVIDER_TIMEOUT',
      message: 'AI सेवा से समय-सीमा में संपर्क नहीं हुआ — सेवा धीमी हो सकती है, थोड़ी देर बाद फिर जाँचिए',
    };
  }
  return {
    status: 502,
    code: 'AI_PROVIDER_UNREACHABLE',
    message: 'AI सेवा से संपर्क नहीं हो पाया — नेटवर्क या सेवा की उपलब्धता जाँचिए',
  };
}

async function postJson(
  provider: string,
  url: string,
  headers: Record<string, string>,
  body: string
): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const failure = probeFailureForNetwork(err);
    const named = err as { name?: unknown; cause?: { name?: unknown; code?: unknown } } | null;
    logger.warn('cowork_ai_probe_failed', {
      provider,
      code: failure.code,
      errorName: typeof named?.name === 'string' ? named.name : 'unknown',
      causeName: typeof named?.cause?.name === 'string' ? named.cause.name : undefined,
      causeCode: typeof named?.cause?.code === 'string' ? named.cause.code : undefined,
    });
    throw new CoworkError(failure.status, failure.code, failure.message);
  }
  // Drain/release the body on both paths so pooled connections are reused
  // cleanly instead of leaking slots on unread responses (H2).
  await res.body?.cancel().catch(() => undefined);
  if (!res.ok) {
    const failure = probeFailureForStatus(res.status);
    throw new CoworkError(failure.status, failure.code, failure.message);
  }
  return res;
}

function openAiChatBody(model: string): string {
  return JSON.stringify({
    model,
    messages: [{ role: 'user', content: 'ping' }],
    max_tokens: 1,
    temperature: 0,
  });
}

export async function probeProvider(
  cfg: AiProviderConfig
): Promise<{ provider: string; model: string }> {
  const provider = cfg.provider;
  if (!isAiProvider(provider)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'AI प्रदाता समर्थित नहीं है');
  }
  const key = cfg.apiKey;
  if (!key && provider !== 'local_ai') throw new CoworkError(400, 'INVALID_INPUT', 'API कुंजी आवश्यक है');
  const model = cfg.model || AI_PROVIDER_DEFAULTS[provider];

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;
    await postJson(provider,
      url,
      { 'x-goog-api-key': key },
      JSON.stringify({
        contents: [{ parts: [{ text: 'ping' }] }],
        generationConfig: { maxOutputTokens: 1 },
      })
    );
    return { provider, model };
  }

  if (provider === 'vertex') {
    const location = cfg.location || 'global';
    if (!AI_PROVIDER_LOCATION_RE.test(location)) {
      throw new CoworkError(400, 'INVALID_INPUT', 'location अमान्य है');
    }
    const host =
      location === 'global' ? 'aiplatform.googleapis.com' : `${location}-aiplatform.googleapis.com`;
    const base = cfg.project
      ? `projects/${encodeURIComponent(cfg.project)}/locations/${encodeURIComponent(location)}/`
      : '';
    const url = `https://${host}/v1/${base}publishers/google/models/${encodeURIComponent(
      model
    )}:generateContent`;
    await postJson(provider,
      url,
      { 'x-goog-api-key': key },
      JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'ping' }] }],
        generationConfig: { maxOutputTokens: 1 },
      })
    );
    return { provider, model };
  }

  if (provider === 'oracle') {
    if (!model) {
      throw new CoworkError(400, 'INVALID_INPUT', 'Oracle Cloud AI के लिए मॉडल आवश्यक है');
    }
    const region = cfg.region || 'us-chicago-1';
    if (!AI_PROVIDER_LOCATION_RE.test(region)) {
      throw new CoworkError(400, 'INVALID_INPUT', 'region अमान्य है');
    }
    await postJson(provider,
      `https://inference.generativeai.${region}.oci.oraclecloud.com/openai/v1/chat/completions`,
      { Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  if (provider === 'sarvam') {
    await postJson(provider,
      'https://api.sarvam.ai/v1/chat/completions',
      { 'api-subscription-key': key, Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  if (provider === 'groq') {
    await postJson(provider,
      'https://api.groq.com/openai/v1/chat/completions',
      { Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  // Self-hosted Vishtuti server on our Oracle VPS (OpenAI-compatible /v1).
  if (provider === 'local_ai') {
    const localBase = integrations.localAiBaseUrl().replace(/\/+$/, '');
    if (!localBase) {
      throw new CoworkError(503, 'NOT_CONFIGURED', 'Vishtuti सेवा का पता सेट नहीं है (VISHTUTI_BASE_URL)');
    }
    const token = integrations.localAiToken();
    await postJson(provider,
      `${localBase}/chat/completions`,
      { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  if (provider === 'opencode') {
    await postJson(provider,
      'https://opencode.ai/inference/openai/v1/chat/completions',
      { Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  // Unreachable for validated callers, but this exported function must
  // never silently send a key to OpenCode for an unknown provider (L19).
  throw new CoworkError(400, 'INVALID_INPUT', 'AI प्रदाता समर्थित नहीं है');
}
