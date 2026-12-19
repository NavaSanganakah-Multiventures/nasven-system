/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork AI provider connection probe — fixed provider endpoints only
 * (no user-supplied URLs, no SSRF). Sends a 1-token ping with the given
 * credentials and reports success/failure without echoing the key.
 */

import { CoworkError } from './cowork.types';
import { integrations } from '../../core/config/env.integrations';
import {
  AI_PROVIDER_DEFAULTS,
  AI_PROVIDER_LOCATION_RE,
  AiProviderConfig,
} from './cowork-ai';

const TIMEOUT_MS = 15_000;

async function postJson(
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
  } catch {
    throw new CoworkError(
      502,
      'AI_PROVIDER_UNREACHABLE',
      'AI सेवा से संपर्क नहीं हो पाया — नेटवर्क या कुंजी क्षेत्र जाँचें'
    );
  }
  if (!res.ok) {
    throw new CoworkError(
      400,
      'AI_PROVIDER_TEST_FAILED',
      `AI सेवा ने अनुरोध अस्वीकार किया (HTTP ${res.status}) — कुंजी और मॉडल जाँचें`
    );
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
  const key = cfg.apiKey;
  if (!key && provider !== 'local_ai') throw new CoworkError(400, 'INVALID_INPUT', 'API कुंजी आवश्यक है');
  const model = cfg.model || AI_PROVIDER_DEFAULTS[provider];

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;
    await postJson(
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
    await postJson(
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
    await postJson(
      `https://inference.generativeai.${region}.oci.oraclecloud.com/openai/v1/chat/completions`,
      { Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  if (provider === 'sarvam') {
    await postJson(
      'https://api.sarvam.ai/v1/chat/completions',
      { 'api-subscription-key': key, Authorization: `Bearer ${key}` },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  if (provider === 'groq') {
    await postJson(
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
    await postJson(
      `${localBase}/chat/completions`,
      { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      openAiChatBody(model)
    );
    return { provider, model };
  }

  await postJson(
    'https://opencode.ai/zen/v1/chat/completions',
    { Authorization: `Bearer ${key}` },
    openAiChatBody(model)
  );
  return { provider, model };
}
