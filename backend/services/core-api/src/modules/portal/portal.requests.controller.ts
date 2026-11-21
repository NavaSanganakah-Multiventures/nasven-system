/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Requests & Quotes Controller (P2) · Rule 12, Rule 16 §1
 *
 * Client: opens a request, reads his requests and quotes, accepts a quote, declines a request.
 * Director / Superadmin only: sends a quote.
 */

import { Context } from 'hono';
import { PortalRequestsService } from './portal.requests.service';
import { isUuid } from './portal.types';
import { resolvePortalOrgId } from './portal.auth';

const orgOrError = (c: Context): string | null => {
  const orgId = resolvePortalOrgId(c);
  return orgId && isUuid(orgId) ? orgId : null;
};
export class PortalRequestsController {
  public static async create(c: Context) {
    const orgId = orgOrError(c);
    if (!orgId) return c.json({ error: 'A valid organization is required' }, 400);
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    try {
      const request = await PortalRequestsService.createRequest(orgId, user?.id ?? null, {
        title: body.title,
        description: body.description,
        category: body.category,
        priority: body.priority,
        projectId: body.projectId ?? null,
      });
      return c.json({ data: request }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
  public static async list(c: Context) {
    const orgId = orgOrError(c);
    if (!orgId) return c.json({ error: 'A valid organization is required' }, 400);
    try {
      return c.json({ data: await PortalRequestsService.listRequests(orgId, c.req.query('status')) });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
  public static async get(c: Context) {
    const orgId = orgOrError(c);
    const requestId = c.req.param('requestId');
    if (!orgId || !isUuid(requestId)) return c.json({ error: 'Valid orgId and requestId are required' }, 400);
    try {
      const request = await PortalRequestsService.getRequest(orgId, requestId);
      if (!request) return c.json({ error: 'Request not found' }, 404);
      return c.json({ data: request });
    } catch (err: any) {
      return c.json({ error: err.message }, 500);
    }
  }
  /** Director / Superadmin only */
  public static async quote(c: Context) {
    const orgId = orgOrError(c);
    const requestId = c.req.param('requestId');
    if (!orgId || !isUuid(requestId)) return c.json({ error: 'Valid orgId and requestId are required' }, 400);
    const user = c.get('user');
    const body = await c.req.json().catch(() => ({}));
    try {
      const quote = await PortalRequestsService.createQuote(orgId, requestId, user?.id ?? null, {
        amountPaise: body.amountPaise,
        gstPercent: body.gstPercent,
        validUntil: body.validUntil ?? null,
        terms: body.terms,
      });
      return c.json({ data: quote }, 201);
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async listQuotes(c: Context) {
    const orgId = orgOrError(c);
    const requestId = c.req.param('requestId');
    if (!orgId || !isUuid(requestId)) return c.json({ error: 'Valid orgId and requestId are required' }, 400);
    try {
      return c.json({ data: await PortalRequestsService.listQuotes(orgId, requestId, c.req.query('status')) });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async acceptQuote(c: Context) {
    const orgId = orgOrError(c);
    const requestId = c.req.param('requestId');
    const quoteId = c.req.param('quoteId');
    if (!orgId || !isUuid(requestId) || !isUuid(quoteId)) return c.json({ error: 'Valid orgId, requestId and quoteId are required' }, 400);
    try {
      return c.json({ data: await PortalRequestsService.acceptQuote(orgId, requestId, quoteId) });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }

  public static async decline(c: Context) {
    const orgId = orgOrError(c);
    const requestId = c.req.param('requestId');
    if (!orgId || !isUuid(requestId)) return c.json({ error: 'Valid orgId and requestId are required' }, 400);
    try {
      const request = await PortalRequestsService.declineRequest(orgId, requestId);
      if (!request) return c.json({ error: 'Request not found, or already accepted' }, 404);
      return c.json({ data: request });
    } catch (err: any) {
      return c.json({ error: err.message }, 400);
    }
  }
}
