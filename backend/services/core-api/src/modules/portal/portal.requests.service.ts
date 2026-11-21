/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Requests & Quotes Service (P2) · Rule 10, Rule 12, Rule 16 §1
 *
 * Rules encoded here:
 * - a client may open a request and accept or decline a quote; he may not quote
 * - a quote is immutable once ACCEPTED (price lock — Rule 16 trust)
 * - accepting one quote declines the others for that request
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import {
  QUOTE_STATUSES,
  REQUEST_CATEGORIES,
  REQUEST_PRIORITIES,
  REQUEST_STATUSES,
  PortalQuoteRow,
  PortalRequestRow,
  QuoteStatus,
  RequestCategory,
  RequestPriority,
  RequestStatus,
  toPublicQuote,
  toPublicRequest,
} from './portal.requests.types';
const REQUEST_COLS = `id, org_id, project_id, requested_by, title, description, category,
              priority, status, created_at, updated_at`;
const QUOTE_COLS = `id, org_id, request_id, amount_paise, gst_percent, valid_until, terms,
              status, accepted_at, created_at, updated_at`;
export class PortalRequestsService {
  public static async createRequest(
    orgId: string,
    userId: string | null,
    input: { title: string; description?: string; category?: string; priority?: string; projectId?: string | null }
  ) {
    if (!isUuid(orgId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId');
    const title = String(input.title || '').trim();
    if (title.length < 5) throw new Error('[PORTAL-REQUESTS] title must be at least 5 characters');
    const category = String(input.category || 'NEW_FEATURE').toUpperCase() as RequestCategory;
    if (!REQUEST_CATEGORIES.includes(category)) throw new Error('[PORTAL-REQUESTS] Invalid category');
    const priority = String(input.priority || 'NORMAL').toUpperCase() as RequestPriority;
    if (!REQUEST_PRIORITIES.includes(priority)) throw new Error('[PORTAL-REQUESTS] Invalid priority');
    const projectId = input.projectId && isUuid(input.projectId) ? input.projectId : null;
    const res = await db.query<PortalRequestRow>(
      `INSERT INTO portal_requests (org_id, project_id, requested_by, title, description, category, priority, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'OPEN')
       RETURNING ${REQUEST_COLS}`,
      [orgId, projectId, userId && isUuid(userId) ? userId : null, title, input.description || null, category, priority]
    );
    return toPublicRequest(res.rows[0]);
  }
  public static async listRequests(orgId: string, status?: string) {
    if (!isUuid(orgId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId');
    const wanted = status ? String(status).toUpperCase() : null;
    if (wanted && !REQUEST_STATUSES.includes(wanted as RequestStatus)) throw new Error('[PORTAL-REQUESTS] Invalid status filter');
    const res = await db.query<PortalRequestRow>(
      `SELECT ${REQUEST_COLS} FROM portal_requests
       WHERE org_id = $1 AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC LIMIT 100`,
      [orgId, wanted]
    );
    return res.rows.map((row) => toPublicRequest(row));
  }

  public static async getRequest(orgId: string, requestId: string) {
    if (!isUuid(orgId) || !isUuid(requestId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId or requestId');
    const req = await db.query<PortalRequestRow>(
      `SELECT ${REQUEST_COLS} FROM portal_requests WHERE org_id = $1 AND id = $2 LIMIT 1`,
      [orgId, requestId]
    );
    if (req.rows.length === 0) return null;
    const quotes = await db.query<PortalQuoteRow>(
      `SELECT ${QUOTE_COLS} FROM portal_quotes WHERE org_id = $1 AND request_id = $2
       ORDER BY created_at DESC`,
      [orgId, requestId]
    );
    return toPublicRequest(req.rows[0], quotes.rows.map(toPublicQuote));
  }

  /** Director / Superadmin only. Sending a quote moves the request to QUOTED. */
  public static async createQuote(
    orgId: string,
    requestId: string,
    actorId: string | null,
    input: { amountPaise: number; gstPercent?: number; validUntil?: string | null; terms?: string }
  ) {
    if (!isUuid(orgId) || !isUuid(requestId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId or requestId');
    const amount = Math.round(Number(input.amountPaise));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('[PORTAL-REQUESTS] amountPaise must be a positive integer');
    const gst = input.gstPercent === undefined ? 18 : Number(input.gstPercent);
    if (!Number.isFinite(gst) || gst < 0 || gst > 28) throw new Error('[PORTAL-REQUESTS] gstPercent must be 0-28');

    const existing = await PortalRequestsService.getRequest(orgId, requestId);
    if (!existing) throw new Error('[PORTAL-REQUESTS] Request not found');
    if (existing.status === 'ACCEPTED') throw new Error('[PORTAL-REQUESTS] Request already accepted — price is locked');

    const res = await db.query<PortalQuoteRow>(
      `INSERT INTO portal_quotes (org_id, request_id, amount_paise, gst_percent, valid_until, terms, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'SENT', $7)
       RETURNING ${QUOTE_COLS}`,
      [orgId, requestId, amount, gst, input.validUntil || null, input.terms || null,
       actorId && isUuid(actorId) ? actorId : null]
    );
    await db.query(
      `UPDATE portal_requests SET status = 'QUOTED', updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id = $2 AND status IN ('OPEN', 'QUOTED')`,
      [orgId, requestId]
    );
    return toPublicQuote(res.rows[0]);
  }

  /** Client accepts a quote: it becomes immutable, siblings are declined, request is ACCEPTED. */
  public static async acceptQuote(orgId: string, requestId: string, quoteId: string) {
    if (!isUuid(orgId) || !isUuid(requestId) || !isUuid(quoteId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId, requestId or quoteId');
    const quote = await db.query<PortalQuoteRow>(
      `SELECT ${QUOTE_COLS} FROM portal_quotes WHERE org_id = $1 AND id = $2 AND request_id = $3 LIMIT 1`,
      [orgId, quoteId, requestId]
    );
    if (quote.rows.length === 0) throw new Error('[PORTAL-REQUESTS] Quote not found');
    if (quote.rows[0].status === 'ACCEPTED') throw new Error('[PORTAL-REQUESTS] Quote already accepted');
    if (quote.rows[0].status !== 'SENT') throw new Error('[PORTAL-REQUESTS] Only a SENT quote can be accepted');

    const accepted = await db.query<PortalQuoteRow>(
      `UPDATE portal_quotes SET status = 'ACCEPTED', accepted_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id = $2 RETURNING ${QUOTE_COLS}`,
      [orgId, quoteId]
    );
    await db.query(
      `UPDATE portal_quotes SET status = 'DECLINED', updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND request_id = $2 AND id <> $3 AND status = 'SENT'`,
      [orgId, requestId, quoteId]
    );
    await db.query(
      `UPDATE portal_requests SET status = 'ACCEPTED', updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id = $2`,
      [orgId, requestId]
    );
    return toPublicQuote(accepted.rows[0]);
  }

  /** Client declines the request itself (no quote taken forward). */
  public static async declineRequest(orgId: string, requestId: string) {
    if (!isUuid(orgId) || !isUuid(requestId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId or requestId');
    const res = await db.query<PortalRequestRow>(
      `UPDATE portal_requests SET status = 'DECLINED', updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id = $2 AND status <> 'ACCEPTED'
       RETURNING ${REQUEST_COLS}`,
      [orgId, requestId]
    );
    if (res.rows.length === 0) return null;
    await db.query(
      `UPDATE portal_quotes SET status = 'DECLINED', updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND request_id = $2 AND status = 'SENT'`,
      [orgId, requestId]
    );
    return toPublicRequest(res.rows[0]);
  }

  public static async listQuotes(orgId: string, requestId: string, status?: string) {
    if (!isUuid(orgId) || !isUuid(requestId)) throw new Error('[PORTAL-REQUESTS] Invalid orgId or requestId');
    const wanted = status ? String(status).toUpperCase() : null;
    if (wanted && !QUOTE_STATUSES.includes(wanted as QuoteStatus)) throw new Error('[PORTAL-REQUESTS] Invalid quote status filter');
    const res = await db.query<PortalQuoteRow>(
      `SELECT ${QUOTE_COLS} FROM portal_quotes
       WHERE org_id = $1 AND request_id = $2 AND ($3::text IS NULL OR status = $3)
       ORDER BY created_at DESC`,
      [orgId, requestId, wanted]
    );
    return res.rows.map(toPublicQuote);
  }
}
