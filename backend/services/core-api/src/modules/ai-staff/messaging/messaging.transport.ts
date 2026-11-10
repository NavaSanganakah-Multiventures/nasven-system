/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — message transport
 *
 * One interface, two implementations. The default is the log transport, which
 * records what would be sent and never touches the network — so a dev or CI run
 * cannot message a real parent. Real SMS goes through the existing Plivo
 * provider only when MESSAGING_TRANSPORT=plivo is set on the VPS.
 *
 * WhatsApp is not wired yet: the marketplace provider needs its own config and
 * DLT registration, so it stays "coming soon" (same pattern as /ai/capabilities).
 */

import { logger } from '../../../core/observability/logger';
import { PlivoService } from '../../marketplace/plivo.service';

export type DispatchChannel = 'SMS' | 'WHATSAPP';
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

/** Default: records the message, sends nothing. */
export class LogTransport implements MessageTransport {
  public readonly channel: DispatchChannel = 'SMS';

  public async send(ctx: SendContext): Promise<SendResult> {
    logger.info('message_simulated', {
      org_id: ctx.orgId,
      to: ctx.to,
      chars: ctx.body.length,
    });
    return { status: 'SIMULATED', providerRef: 'log-transport' };
  }
}

/** Real SMS through the existing Plivo provider (env-gated). */
export class PlivoSmsTransport implements MessageTransport {
  public readonly channel: DispatchChannel = 'SMS';

  public async send(ctx: SendContext): Promise<SendResult> {
    try {
      const result: any = await PlivoService.sendSms(ctx.orgId, ctx.userId, {
        to: ctx.to,
        text: ctx.body,
      });
      return { status: 'SENT', providerRef: String(result?.messageUuid || result?.id || 'plivo') };
    } catch (err: any) {
      logger.error('message_send_failed', {
        org_id: ctx.orgId,
        error: err?.message || 'unknown error',
      });
      return { status: 'FAILED', error: err?.message || 'transport error' };
    }
  }
}

export const selectTransport = (): MessageTransport =>
  String(process.env.MESSAGING_TRANSPORT || '').toLowerCase() === 'plivo'
    ? new PlivoSmsTransport()
    : new LogTransport();
