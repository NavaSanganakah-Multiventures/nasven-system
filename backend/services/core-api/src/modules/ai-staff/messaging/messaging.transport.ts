/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — message transport
 *
 * One interface, one implementation for now. `LogTransport` records what would
 * be sent and never touches the network, so a dev or CI run cannot message a
 * real parent.
 *
 * WhatsApp is the intended channel. SMS is deliberately not part of this
 * pipeline: no Plivo SMS wiring, no SMS fallback, no provider config to keep
 * alive. When the WhatsApp provider (marketplace) and its template approval
 * exist, a WhatsApp transport implements this same interface and nothing else
 * in the pipeline changes.
 */

import { logger } from '../../../core/observability/logger';

export type DispatchChannel = 'WHATSAPP';
export type DispatchStatus = 'SENT' | 'SIMULATED' | 'FAILED';

export interface SendContext {
  orgId: string;
  userId: string;
  to: string;
  body: string;
}

export interface SendResult {
  status: DispatchStatus;
  providerRef?: string;
  error?: string;
}

export interface MessageTransport {
  channel: DispatchChannel;
  send(ctx: SendContext): Promise<SendResult>;
}

/** Default (and only) transport: records the message, sends nothing. */
export class LogTransport implements MessageTransport {
  public readonly channel: DispatchChannel = 'WHATSAPP';

  public async send(ctx: SendContext): Promise<SendResult> {
    logger.info('message_simulated', {
      org_id: ctx.orgId,
      to: ctx.to,
      chars: ctx.body.length,
    });
    return { status: 'SIMULATED', providerRef: 'log-transport' };
  }
}

/** WhatsApp provider is not configured yet — the pipeline records only. */
export const selectTransport = (): MessageTransport => new LogTransport();
