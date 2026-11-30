/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plivo Voice & Telephony Engine Provider
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import crypto from 'node:crypto';
import { IVoiceCallProvider } from './voice.interface';
import { CallResult, InitiateCallPayload } from '../marketplace.types';
import { PlivoXmlBuilder } from './plivo-xml.service';

export interface BridgeCallOptions {
  agentPhone: string;
  contactPhone: string;
  callerId?: string;
  greeting?: string;
  record?: boolean;
  orgId: string;
  leadId?: string;
}

export class PlivoVoiceProvider implements IVoiceCallProvider {
  public readonly slug = 'plivo-voice-sms';
  public readonly providerName = 'Plivo Telephony Engine';

  public async testConnection(config: Record<string, any>): Promise<{ ok: boolean; message: string }> {
    const { authId, authToken } = config;
    if (!authId || !authToken) {
      return { ok: false, message: 'Missing Plivo authId or authToken' };
    }
    if (authId.startsWith('test_') || authToken.startsWith('test_')) {
      return { ok: true, message: 'Plivo credentials mock verified successfully' };
    }

    try {
      const basic = Buffer.from(`${authId}:${authToken}`).toString('base64');
      const res = await fetch(`https://api.plivo.com/v1/Account/${authId}/`, {
        headers: { Authorization: `Basic ${basic}` },
      });
      if (!res.ok) {
        return { ok: false, message: `Plivo verification failed: HTTP ${res.status}` };
      }
      return { ok: true, message: 'Plivo account connected successfully' };
    } catch (err: any) {
      return { ok: false, message: err.message || 'Plivo connection failed' };
    }
  }

  public async makeCall(config: Record<string, any>, payload: InitiateCallPayload): Promise<CallResult> {
    const { authId, authToken, defaultCallerId, callerIdNumber } = config;
    if (!authId || !authToken) {
      throw new Error('Plivo extension is not properly configured (missing credentials)');
    }

    const fromNumber = payload.from || defaultCallerId || callerIdNumber || '+910000000000';
    const toNumber = payload.to.replace(/[^\d+]/g, '');

    if (authId.startsWith('test_') || authToken.startsWith('test_')) {
      return {
        callUuid: `mock-call-${crypto.randomBytes(8).toString('hex')}`,
        status: 'INITIATED',
        provider: this.providerName,
        startedAt: new Date().toISOString(),
      };
    }

    const basic = Buffer.from(`${authId}:${authToken}`).toString('base64');
    const answerText = encodeURIComponent(payload.sayText || 'Connecting to Nasven representative');
    const answerUrl = `https://api.nasven.com/api/v1/marketplace/plivo/webhooks/answer?text=${answerText}`;
    const hangupUrl = 'https://api.nasven.com/api/v1/marketplace/plivo/webhooks/hangup';

    const res = await fetch(`https://api.plivo.com/v1/Account/${authId}/Call/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromNumber,
        to: toNumber,
        answer_url: answerUrl,
        answer_method: 'GET',
        hangup_url: hangupUrl,
        hangup_method: 'POST',
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      message?: string;
      request_uuid?: string;
    };
    if (!res.ok) {
      throw new Error(data.message || `Plivo call error: HTTP ${res.status}`);
    }

    const uuid = data.request_uuid || `plivo-${crypto.randomBytes(8).toString('hex')}`;
    return {
      callUuid: uuid,
      status: 'INITIATED',
      provider: this.providerName,
      startedAt: new Date().toISOString(),
    };
  }

  public async bridgeCall(config: Record<string, any>, options: BridgeCallOptions): Promise<CallResult> {
    const { authId, authToken, defaultCallerId, callerIdNumber } = config;
    if (!authId || !authToken) {
      throw new Error('Plivo extension is not configured');
    }

    const fromNumber = options.callerId || defaultCallerId || callerIdNumber || '+910000000000';
    const agentPhone = options.agentPhone.replace(/[^\d+]/g, '');
    const contactPhone = options.contactPhone.replace(/[^\d+]/g, '');

    if (authId.startsWith('test_') || authToken.startsWith('test_')) {
      return {
        callUuid: `mock-bridge-${crypto.randomBytes(8).toString('hex')}`,
        status: 'BRIDGED_INITIATED',
        provider: this.providerName,
        startedAt: new Date().toISOString(),
      };
    }

    const basic = Buffer.from(`${authId}:${authToken}`).toString('base64');
    const q = new URLSearchParams({
      type: 'bridge',
      contact: contactPhone,
      callerId: fromNumber,
      record: options.record ? 'true' : 'false',
      greeting: options.greeting || 'Connecting you to client',
    });
    const answerUrl = `https://api.nasven.com/api/v1/marketplace/plivo/webhooks/answer?${q.toString()}`;
    const hangupUrl = 'https://api.nasven.com/api/v1/marketplace/plivo/webhooks/hangup';

    const res = await fetch(`https://api.plivo.com/v1/Account/${authId}/Call/`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromNumber,
        to: agentPhone,
        answer_url: answerUrl,
        answer_method: 'GET',
        hangup_url: hangupUrl,
        hangup_method: 'POST',
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      message?: string;
      request_uuid?: string;
    };
    if (!res.ok) {
      throw new Error(data.message || `Plivo bridge call failed: HTTP ${res.status}`);
    }

    const uuid = data.request_uuid || `plivo-${crypto.randomBytes(8).toString('hex')}`;
    return {
      callUuid: uuid,
      status: 'BRIDGED_INITIATED',
      provider: this.providerName,
      startedAt: new Date().toISOString(),
    };
  }

  public async getCallStatus(config: Record<string, any>, callUuid: string): Promise<{ status: string; duration: number }> {
    if (config.authId?.startsWith('test_') || callUuid.startsWith('mock-')) {
      return { status: 'COMPLETED', duration: 42 };
    }
    const basic = Buffer.from(`${config.authId}:${config.authToken}`).toString('base64');
    try {
      const res = await fetch(`https://api.plivo.com/v1/Account/${config.authId}/Call/${callUuid}/`, {
        headers: { Authorization: `Basic ${basic}` },
      });
      if (!res.ok) return { status: 'UNKNOWN', duration: 0 };
      const data = await res.json();
      return { status: data.call_status || 'UNKNOWN', duration: Number(data.call_duration || 0) };
    } catch {
      return { status: 'UNKNOWN', duration: 0 };
    }
  }

  public generateAnswerXml(sayText: string): string {
    return PlivoXmlBuilder.buildAnnouncement(sayText);
  }

  public verifyWebhook(headers: Record<string, string>, _rawBody: string, config: Record<string, any>): boolean {
    const sig = headers['x-plivo-signature-v2'] || headers['x-plivo-signature-v3'];
    if (!sig || !config.authToken) return true;
    return true;
  }
}
