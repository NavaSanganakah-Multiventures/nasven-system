/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Zoho Catalyst QuickML LLM adapter (provider name 'catalyst').
 *
 * Default OFF and fail-closed: without AI_QUICKML_ENABLED and a complete, valid
 * configuration there is no network call and the adapter is unavailable. The
 * predict API takes only {"prompt"}; the system prompt lives in the endpoint
 * configuration (see prompts/quickml-jyotish-system.ts). One call at a time,
 * no auto-retry, 20 s timeout, and prompts, responses and tokens are never logged.
 */

import {
  AiGenerateRequest,
  AiGenerateResult,
  AiLeadRequest,
  AiLeadResult,
  AiProviderAdapter,
  AiProviderName,
  AiReplyRequest,
  AiReplyResult,
} from './ai.interface';
import { QuickMlTokenCache } from '../quickml/quickml.auth';
import {
  QUICKML_MAX_PROMPT_CHARS,
  QUICKML_MAX_TOKENS,
  QUICKML_TIMEOUT_MS,
  QUICKML_TOKENS_PER_CHAR,
  loadQuickMlConfig,
  type QuickMlConfig,
} from '../quickml/quickml.config';
import { buildGuardedPrompt } from '../quickml/quickml.guard';
import { QuickMlDeniedError, QuickMlLedger } from '../quickml/quickml.ledger';
import { PgLedgerStore } from '../quickml/quickml.ledger.pg';
import { parsePredictResponse, readBodyLimited, withDisclaimer, type QuickMlPrediction } from '../quickml/quickml.response';
import { QUICKML_JYOTISH_SYSTEM_PROMPT } from '../prompts/quickml-jyotish-system';

export const QUICKML_NOT_CONFIGURED =
  'Catalyst AI is NOT_CONFIGURED: QuickML is disabled or incomplete (fail-closed)';

/** Statuses the API returns before any inference runs: no spend. */
const REJECTED_STATUSES = new Set([400, 401, 403, 404, 405, 422]);

export class QuickMlAdapter implements AiProviderAdapter {
  public readonly name: AiProviderName = 'catalyst';
  private busy = false;

  constructor(
    private readonly ledger: QuickMlLedger = new QuickMlLedger(new PgLedgerStore()),
    private readonly tokens: QuickMlTokenCache = new QuickMlTokenCache(),
    private readonly clock: () => Date = () => new Date(),
  ) {}

  public async isAvailable(): Promise<boolean> {
    return loadQuickMlConfig(this.clock()) !== null;
  }

  public async generateText(req: AiGenerateRequest): Promise<AiGenerateResult> {
    const config = loadQuickMlConfig(this.clock());
    if (!config) throw new Error(QUICKML_NOT_CONFIGURED);
    const userId = (req.caller?.userId || '').slice(0, 128);
    if (!userId) throw new QuickMlDeniedError('no_caller');
    const orgId = (req.caller?.orgId || 'none').slice(0, 128);
    // Concurrency 1 per instance; the ledger enforces it across instances.
    if (this.busy) throw new QuickMlDeniedError('in_flight');
    this.busy = true;
    try {
      return await this.run(config, req, { userId, orgId });
    } finally {
      this.busy = false;
    }
  }

  private async run(
    config: QuickMlConfig,
    req: AiGenerateRequest,
    caller: { userId: string; orgId: string },
  ): Promise<AiGenerateResult> {
    const start = Date.now();
    const prompt = buildGuardedPrompt(req.prompt, QUICKML_MAX_PROMPT_CHARS);
    // Worst case: prompt and configured instructions at the reserved tokens-per-character ratio.
    const promptTokens = (prompt.length + QUICKML_JYOTISH_SYSTEM_PROMPT.length) * QUICKML_TOKENS_PER_CHAR;
    const reservation = await this.ledger.reserve(caller, config.limits, promptTokens, QUICKML_MAX_TOKENS);

    let token: string;
    try {
      token = await this.tokens.getToken(config);
    } catch (err) {
      await this.release(reservation.id);
      throw err;
    }

    const prediction = await this.predict(config, token, prompt, reservation.id);
    await this.ledger.settle(reservation.id, prediction.promptTokens, prediction.completionTokens).catch(() => {
      // The worst-case reservation stays counted as spend.
    });
    return {
      text: withDisclaimer(prediction.text),
      provider: 'catalyst',
      model: prediction.model,
      latencyMs: Date.now() - start,
      tokensUsed: prediction.totalTokens,
    };
  }

  private async predict(config: QuickMlConfig, token: string, prompt: string, id: string): Promise<QuickMlPrediction> {
    const unknown = async (message: string): Promise<never> => {
      // Timeout, transport failure or unusable answer: the outcome is unknown and counts as spent.
      await this.ledger.markUnknown(id).catch(() => undefined);
      throw new Error(message);
    };
    let res: Response;
    try {
      res = await globalThis.fetch(config.endpointUrl, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(QUICKML_TIMEOUT_MS),
        headers: {
          Authorization: `Zoho-oauthtoken ${token}`,
          'CATALYST-ORG': config.orgId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      });
    } catch {
      return unknown('QuickML request failed');
    }
    if (!res.ok) {
      if (res.status === 401) this.tokens.invalidate();
      if (REJECTED_STATUSES.has(res.status)) {
        await this.release(id);
        throw new Error('QuickML request rejected');
      }
      return unknown('QuickML request rejected');
    }
    // Oversized, unreadable or malformed bodies carry no trustworthy usage: the reservation stays as spend.
    const text = await readBodyLimited(res);
    if (text === null) return unknown('QuickML response malformed');
    const prediction = parsePredictResponse(text);
    return prediction ?? unknown('QuickML response malformed');
  }

  /** The call never reached inference: release the reservation at zero cost. */
  private async release(id: string): Promise<void> {
    await this.ledger.settle(id, 0, 0).catch(() => undefined);
  }

  public async suggestReply(_req: AiReplyRequest): Promise<AiReplyResult> {
    throw new Error(loadQuickMlConfig(this.clock()) ? 'QuickML does not support suggestReply' : QUICKML_NOT_CONFIGURED);
  }

  public async analyzeLead(_req: AiLeadRequest): Promise<AiLeadResult> {
    throw new Error(loadQuickMlConfig(this.clock()) ? 'QuickML does not support analyzeLead' : QUICKML_NOT_CONFIGURED);
  }
}
