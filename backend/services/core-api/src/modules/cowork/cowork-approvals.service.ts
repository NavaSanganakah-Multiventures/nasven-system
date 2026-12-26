/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Human-in-the-loop approvals for Cowork connector WRITE actions.
 * Rule: no edit/write ever executes silently — a pending approval must be
 * explicitly Allowed by the user in the UI (Allow/Deny), executes exactly
 * once, and expires after 15 minutes. Denied/expired requests never run.
 * Reads (chat context, lists, PDFs) are not gated; only writes are.
 */

import { db } from '../../core/db/pool';
import { CoworkError } from './cowork.types';
import { assertZohoOrgId, getZohoAccessToken } from './cowork-zoho';
import { isInvoiceStatusAction, updateZohoInvoiceStatus } from './cowork-zoho-write';
import type { InvoiceStatusAction } from './cowork-zoho-write';
import { dispatchGithubWorkflow, validateGithubDispatchPayload } from './cowork-github-actions';
import { getMoreAccessToken } from './cowork-more-connectors';

export type ApprovalStatus = 'pending' | 'allowed' | 'denied' | 'executed' | 'expired';

export interface ApprovalRow {
  id: string;
  user_id: string;
  provider: string;
  action: string;
  payload: Record<string, unknown>;
  status: ApprovalStatus;
  result_message: string | null;
  created_at: string | Date;
  decided_at: string | Date | null;
  executed_at: string | Date | null;
  expires_at: string | Date;
}

async function q<T>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(text, params);
  return result.rows;
}

const RECORD_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** The write actions supported today (all approval-gated). */
export const APPROVAL_ACTION_INVOICE_STATUS = 'zoho_invoice_status';
export const APPROVAL_ACTION_GITHUB_DISPATCH = 'github_workflow_dispatch';

export interface InvoiceStatusPayload {
  invoiceId: string;
  organizationId: string;
  status: InvoiceStatusAction;
}

/** Pure payload validation/normalisation for the Zoho invoice-status action. */
export function validateZohoInvoiceStatusPayload(payload: unknown): InvoiceStatusPayload {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'कार्रवाई विवरण आवश्यक है');
  }
  const p = payload as Record<string, unknown>;
  const invoiceId = typeof p.invoiceId === 'string' ? p.invoiceId.trim() : '';
  if (!RECORD_ID_RE.test(invoiceId)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'invoice आईडी अमान्य है');
  }
  const organizationId = assertZohoOrgId(typeof p.organizationId === 'string' ? p.organizationId : '');
  if (!isInvoiceStatusAction(p.status)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'invoice स्थिति अमान्य है');
  }
  return { invoiceId, organizationId, status: p.status };
}

/** Validates + normalises a payload for any supported approval action. */
export function validateApprovalPayload(action: string, payload: unknown): Record<string, unknown> {
  if (action === APPROVAL_ACTION_INVOICE_STATUS) {
    return { ...validateZohoInvoiceStatusPayload(payload) };
  }
  if (action === APPROVAL_ACTION_GITHUB_DISPATCH) {
    return { ...validateGithubDispatchPayload(payload) };
  }
  throw new CoworkError(400, 'INVALID_INPUT', 'यह कार्रवाई समर्थित नहीं है');
}

/** Pure decide transition: pending-(unexpired) -> allowed|denied; else no-op markers. */
export function approvalDecideOutcome(
  row: Pick<ApprovalRow, 'status' | 'expires_at'>,
  allow: boolean,
  now: Date = new Date()
): 'allowed' | 'denied' | 'expired' | 'invalid' {
  if (row.status !== 'pending') return 'invalid';
  if (new Date(row.expires_at).getTime() <= now.getTime()) return 'expired';
  return allow ? 'allowed' : 'denied';
}

/** Once a remote write is attempted, even a 4xx response cannot prove no side effect. */
async function loadApproval(userId: string, id: string, query = q): Promise<ApprovalRow> {
  const rows = await query<ApprovalRow>(
    'SELECT * FROM cowork_approvals WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (!rows[0]) throw new CoworkError(404, 'NOT_FOUND', 'अनुरोध नहीं मिला');
  return rows[0];
}

async function markExpired(row: ApprovalRow): Promise<void> {
  await q("UPDATE cowork_approvals SET status = 'expired' WHERE id = $1 AND status = 'pending'", [row.id]);
}

export async function createApproval(
  userId: string,
  provider: string,
  action: string,
  payload: unknown
): Promise<ApprovalRow> {
  if (provider !== 'zoho_books' && provider !== 'github') {
    throw new CoworkError(400, 'INVALID_INPUT', 'provider अमान्य है');
  }
  const clean = validateApprovalPayload(action, payload);
  const rows = await q<ApprovalRow>(
    `INSERT INTO cowork_approvals (user_id, provider, action, payload)
     VALUES ($1, $2, $3, $4::jsonb) RETURNING *`,
    [userId, provider, action, JSON.stringify(clean)]
  );
  return rows[0];
}

export async function listApprovals(userId: string, status?: string): Promise<ApprovalRow[]> {
  if (status !== undefined && !['pending', 'allowed', 'denied', 'executed', 'expired'].includes(status)) {
    throw new CoworkError(400, 'INVALID_INPUT', 'स्थिति अमान्य है');
  }
  if (status) {
    return q<ApprovalRow>(
      'SELECT * FROM cowork_approvals WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 30',
      [userId, status]
    );
  }
  return q<ApprovalRow>(
    'SELECT * FROM cowork_approvals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30',
    [userId]
  );
}

export async function decideApproval(userId: string, id: string, allow: boolean): Promise<ApprovalRow> {
  const row = await loadApproval(userId, id);
  const outcome = approvalDecideOutcome(row, allow);
  if (outcome === 'invalid') {
    throw new CoworkError(409, 'ALREADY_DECIDED', 'इस अनुरोध पर निर्णय पहले ही लिया जा चुका है');
  }
  if (outcome === 'expired') {
    await markExpired(row);
    throw new CoworkError(409, 'APPROVAL_EXPIRED', 'अनुरोध की अवधि समाप्त हो गई — फिर से अनुरोध करें');
  }
  const rows = await q<ApprovalRow>(
    `UPDATE cowork_approvals SET status = $3, decided_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING *`,
    [id, userId, outcome]
  );
  if (!rows[0]) {
    throw new CoworkError(409, 'ALREADY_DECIDED', 'इस अनुरोध पर निर्णय पहले ही लिया जा चुका है');
  }
  return rows[0];
}

/** Runs the approved write exactly once (atomic claim before external I/O). */
export async function executeApproval(userId: string, id: string, deps = {
  query: q, getZohoAccessToken, updateZohoInvoiceStatus, getMoreAccessToken, dispatchGithubWorkflow,
}): Promise<ApprovalRow> {
  // Claim the row atomically BEFORE calling Zoho/GitHub so concurrent clicks
  // cannot execute the external side effect twice.
  const claimed = await deps.query<ApprovalRow>(
    `UPDATE cowork_approvals
     SET status = 'executed', executed_at = CURRENT_TIMESTAMP, result_message = $3
     WHERE id = $1 AND user_id = $2 AND status = 'allowed'
       AND expires_at > CURRENT_TIMESTAMP
     RETURNING *`,
    [id, userId, 'निष्पादन जारी…']
  );
  const row = claimed[0];
  if (!row) {
    const existing = await loadApproval(userId, id, deps.query);
    const expired = new Date(existing.expires_at).getTime() <= Date.now();
    if ((existing.status === 'pending' || existing.status === 'allowed') && expired) {
      await deps.query(
        "UPDATE cowork_approvals SET status = 'expired' WHERE id = $1 AND user_id = $2 AND status IN ('pending', 'allowed')",
        [id, userId]
      );
      throw new CoworkError(409, 'APPROVAL_EXPIRED', 'अनुरोध की अवधि समाप्त हो गई — फिर से अनुरोध करें');
    }
    if (existing.status === 'executed') {
      throw new CoworkError(409, 'ALREADY_DECIDED', 'यह कार्रवाई पहले ही निष्पादित हो चुकी है');
    }
    throw new CoworkError(409, 'NOT_ALLOWED', 'पहले अनुमति (Allow) दें — बिना अनुमति कोई बदलाव नहीं होगा');
  }
  let resultMessage: string;
  let externalSent = false;
  try {
    if (row.action === APPROVAL_ACTION_INVOICE_STATUS) {
      const payload = validateZohoInvoiceStatusPayload(row.payload);
      // Resolve/refresh OAuth token before marking write as in-flight so a
      // token-refresh 502 reverts cleanly to 'allowed' for retry.
      await deps.getZohoAccessToken(userId);
      externalSent = true;
      const data = await deps.updateZohoInvoiceStatus(userId, payload.organizationId, payload.invoiceId, payload.status);
      const zohoMsg = typeof data.message === 'string' && data.message.trim() ? data.message.trim() : '';
      resultMessage = `स्थिति बदली गई: ${payload.status}${zohoMsg ? ` (${zohoMsg})` : ''}`.slice(0, 300);
    } else if (row.action === APPROVAL_ACTION_GITHUB_DISPATCH) {
      const payload = validateGithubDispatchPayload(row.payload);
      await deps.getMoreAccessToken(userId, 'github');
      externalSent = true;
      await deps.dispatchGithubWorkflow(userId, payload);
      resultMessage = `workflow चलाया गया: ${payload.workflowId} @ ${payload.ref} (${payload.owner}/${payload.repo})`.slice(0, 300);
    } else {
      throw new CoworkError(400, 'INVALID_INPUT', 'यह कार्रवाई समर्थित नहीं है');
    }
  } catch (e) {
    const retryable = !externalSent;
    const message = retryable
      ? 'कार्रवाई शुरू नहीं हुई — फिर से प्रयास करें'
      : 'स्थिति अस्पष्ट — पुनरावृत्ति रोकने हेतु लॉक';
    if (retryable) {
      // Only a pre-send failure can safely return to allowed.
      await deps.query(
        "UPDATE cowork_approvals SET status = 'allowed', executed_at = NULL, result_message = $3 WHERE id = $1 AND user_id = $2 AND status = 'executed'",
        [id, userId, message]
      );
    } else {
      // Any remote response may follow a completed side effect; keep it locked.
      await deps.query(
        "UPDATE cowork_approvals SET result_message = $3 WHERE id = $1 AND user_id = $2 AND status = 'executed'",
        [id, userId, message]
      );
    }
    if (retryable && e instanceof CoworkError && (e.code === 'INVALID_INPUT' || e.code === 'NOT_CONNECTED')) throw e;
    throw new CoworkError(503, retryable ? 'CONNECTOR_NOT_READY' : 'EXECUTION_UNCERTAIN', message);
  }
  const rows = await deps.query<ApprovalRow>(
    'UPDATE cowork_approvals SET result_message = $3 WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId, resultMessage]
  );
  return rows[0] ?? { ...row, result_message: resultMessage };
}
