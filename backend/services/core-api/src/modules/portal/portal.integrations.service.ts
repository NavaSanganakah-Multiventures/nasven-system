/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Unified Integrations Service (Rule 16 §2.1, Rule 15)
 *
 * Manages verification, status inspection, and webhook cryptographic
 * signing for client-owned third-party services (WhatsApp, Razorpay, Webhooks).
 */

import crypto from 'node:crypto';
import { db } from '../../core/db/pool';
import { isUuid, PortalConnectionPublic, PortalProvider } from './portal.types';
import { PortalConnectionsService } from './portal.connections.service';

export interface IntegrationStatusSummary {
  orgId: string;
  github: { configured: boolean; status?: string; externalId?: string | null };
  cloudflare: { configured: boolean; status?: string; externalId?: string | null };
  whatsapp: { configured: boolean; status?: string };
  razorpay: { configured: boolean; status?: string };
}

export class PortalIntegrationsService {
  /**
   * Aggregates live connection status across all integration providers for a client.
   */
  public static async getTenantIntegrationsStatus(
    orgId: string
  ): Promise<IntegrationStatusSummary> {
    if (!isUuid(orgId)) {
      throw new Error('[PORTAL-INTEGRATIONS] Invalid orgId format');
    }

    const conns: PortalConnectionPublic[] = await PortalConnectionsService.listByOrg(orgId);
    const byProvider = new Map<PortalProvider, PortalConnectionPublic>(
      conns.map((c) => [c.provider, c])
    );

    const gh = byProvider.get('github');
    const cf = byProvider.get('cloudflare');
    const wa = byProvider.get('whatsapp');
    const rzp = byProvider.get('razorpay');

    return {
      orgId,
      github: {
        configured: Boolean(gh && gh.status === 'ACTIVE'),
        status: gh?.status,
        externalId: gh?.externalId,
      },
      cloudflare: {
        configured: Boolean(cf && cf.status === 'ACTIVE'),
        status: cf?.status,
        externalId: cf?.externalId,
      },
      whatsapp: {
        configured: Boolean(wa && wa.status === 'ACTIVE'),
        status: wa?.status,
      },
      razorpay: {
        configured: Boolean(rzp && rzp.status === 'ACTIVE'),
        status: rzp?.status,
      },
    };
  }

  /**
   * Validates WhatsApp Business configuration requirements.
   */
  public static validateWhatsAppConfig(secretPayload: string): {
    valid: boolean;
    wabaId?: string;
    phoneNumberId?: string;
    error?: string;
  } {
    try {
      const parsed = JSON.parse(secretPayload);
      if (!parsed.accessToken || typeof parsed.accessToken !== 'string') {
        return { valid: false, error: 'accessToken string is required' };
      }
      if (!parsed.phoneNumberId || typeof parsed.phoneNumberId !== 'string') {
        return { valid: false, error: 'phoneNumberId string is required' };
      }
      return {
        valid: true,
        wabaId: parsed.wabaId,
        phoneNumberId: parsed.phoneNumberId,
      };
    } catch {
      return { valid: false, error: 'Payload must be valid JSON containing accessToken and phoneNumberId' };
    }
  }

  /**
   * Validates Razorpay API credentials format.
   */
  public static validateRazorpayConfig(keyId: string, keySecret: string): {
    valid: boolean;
    error?: string;
  } {
    if (!keyId || typeof keyId !== 'string' || !keyId.startsWith('rzp_')) {
      return { valid: false, error: "Razorpay Key ID must start with 'rzp_'" };
    }
    if (!keySecret || typeof keySecret !== 'string' || keySecret.length < 16) {
      return { valid: false, error: 'Razorpay Key Secret must be at least 16 characters' };
    }
    return { valid: true };
  }

  /**
   * Generates HMAC-SHA256 signature for outgoing webhook payload.
   */
  public static signWebhookPayload(payload: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  /**
   * Verifies incoming webhook signature using timingSafeEqual.
   */
  public static verifyWebhookSignature(
    payload: string,
    signature: string,
    secret: string
  ): boolean {
    if (!signature || !secret) return false;
    const cleanSig = signature.startsWith('sha256=') ? signature.slice(7) : signature;
    const computed = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    const computedBuf = Buffer.from(computed, 'utf-8');
    const sigBuf = Buffer.from(cleanSig, 'utf-8');

    if (computedBuf.length !== sigBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(computedBuf, sigBuf);
  }
}
