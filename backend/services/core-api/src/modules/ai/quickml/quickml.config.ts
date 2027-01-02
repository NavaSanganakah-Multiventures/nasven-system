/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * QuickML client configuration. Fail-closed: anything missing, malformed or
 * expired yields null, and a null config means no network call is ever made.
 */

import { integrations } from '../../../core/config/env.integrations';
import { isBlockedInternalHost } from '../../../core/security/url-guard';
import { QUICKML_SYSTEM_PROMPT_SHA256 } from '../prompts/quickml-jyotish-system';

export const QUICKML_API_HOST = 'api.catalyst.zoho.in';
export const QUICKML_ACCOUNTS_HOST = 'accounts.zoho.in';
export const QUICKML_TOKEN_URL = `https://${QUICKML_ACCOUNTS_HOST}/oauth/v2/token`;
export const QUICKML_ALLOWED_HOSTS: readonly string[] = [QUICKML_API_HOST, QUICKML_ACCOUNTS_HOST];

export const QUICKML_TIMEOUT_MS = 20_000;
export const QUICKML_MAX_TOKENS = 1024;
export const QUICKML_MAX_PROMPT_CHARS = 8000;
/**
 * Reserved input tokens per character. Devanagari usually needs more than one token
 * per character, so 3 is used until the staging eval measures the real ratio.
 */
export const QUICKML_TOKENS_PER_CHAR = 3;
/** Output cost 34 and input cost 17 micro-rupees per token (Rs 34 / Rs 17 per million). */
export const MICRO_INR_PER_INPUT_TOKEN = 17;
export const MICRO_INR_PER_OUTPUT_TOKEN = 34;

export interface QuickMlLimits {
  monthlyCapMicroInr: number;
  dailyTokens: number;
  dailyCalls: number;
  userDailyCalls: number;
  orgDailyCalls: number;
}

export interface QuickMlConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  orgId: string;
  projectId: string;
  endpointUrl: string;
  expiresAt: Date;
  limits: QuickMlLimits;
}

/** Defaults come from plan/catalyst-quickml-cost-and-eval.md section 5; ceilings cannot be exceeded by env. */
const LIMIT_SPEC = {
  monthlyInr: { fallback: 2500, ceiling: 12500 },
  dailyTokens: { fallback: 1_000_000, ceiling: 2_000_000 },
  dailyCalls: { fallback: 500, ceiling: 1000 },
  userDailyCalls: { fallback: 20, ceiling: 50 },
  orgDailyCalls: { fallback: 100, ceiling: 200 },
} as const;

function boundedInt(raw: string, spec: { fallback: number; ceiling: number }): number {
  if (!/^\d{1,9}$/.test(raw)) return spec.fallback;
  return Math.min(Number(raw), spec.ceiling);
}

export function resolveLimits(): QuickMlLimits {
  return {
    monthlyCapMicroInr:
      boundedInt(integrations.quickmlMonthlyCapInr(), LIMIT_SPEC.monthlyInr) * 1_000_000,
    dailyTokens: boundedInt(integrations.quickmlDailyTokens(), LIMIT_SPEC.dailyTokens),
    dailyCalls: boundedInt(integrations.quickmlDailyCalls(), LIMIT_SPEC.dailyCalls),
    userDailyCalls: boundedInt(integrations.quickmlUserDailyCalls(), LIMIT_SPEC.userDailyCalls),
    orgDailyCalls: boundedInt(integrations.quickmlOrgDailyCalls(), LIMIT_SPEC.orgDailyCalls),
  };
}

/** True only for https://api.catalyst.zoho.in/quickml/v1/project/<projectId>/.../endpoints/predict. */
export function isValidEndpointUrl(raw: string, projectId: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== QUICKML_API_HOST) return false;
    if (isBlockedInternalHost(url.hostname)) return false;
    if (url.username || url.password || url.port || url.search || url.hash) return false;
    if (url.href !== `https://${QUICKML_API_HOST}${url.pathname}`) return false;
    const match = /^\/quickml\/v1\/project\/(\d+)\/(?:[\w-]+\/)*endpoints\/predict$/.exec(url.pathname);
    return Boolean(match) && match![1] === projectId;
  } catch {
    return false;
  }
}

function parseExpiry(raw: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/.test(raw)) return null;
  const value = new Date(raw.length === 10 ? `${raw}T23:59:59Z` : raw);
  return Number.isNaN(value.getTime()) ? null : value;
}

/** Returns a complete configuration, or null when QuickML must stay unavailable. */
export function loadQuickMlConfig(now: Date = new Date()): QuickMlConfig | null {
  if (!integrations.quickmlEnabled()) return null;
  const clientId = integrations.quickmlClientId();
  const clientSecret = integrations.quickmlClientSecret();
  const refreshToken = integrations.quickmlRefreshToken();
  const orgId = integrations.quickmlOrgId();
  const projectId = integrations.quickmlProjectId();
  const endpointUrl = integrations.quickmlEndpointUrl();
  if (!clientId || !clientSecret || !refreshToken) return null;
  if (!/^\d{1,30}$/.test(orgId) || !/^\d{1,30}$/.test(projectId)) return null;
  const domain = integrations.quickmlApiDomain();
  if (domain && domain !== QUICKML_API_HOST) return null;
  if (!isValidEndpointUrl(endpointUrl, projectId)) return null;
  // The operator records the hash of the prompt pasted into the endpoint; a stale or missing record refuses to run.
  if (integrations.quickmlSystemPromptSha256() !== QUICKML_SYSTEM_PROMPT_SHA256) return null;
  const expiresAt = parseExpiry(integrations.quickmlExpiresAt());
  if (!expiresAt || expiresAt.getTime() <= now.getTime()) return null;
  return {
    clientId, clientSecret, refreshToken, orgId, projectId, endpointUrl, expiresAt,
    limits: resolveLimits(),
  };
}
