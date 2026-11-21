/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Intake Service (P1) · Rule 10, Rule 12, Rule 16 §1
 */

import { db } from '../../core/db/pool';
import { isUuid } from './portal.types';
import {
  DEFAULT_INTAKE_SCHEMA,
  INTAKE_PLAN_CODES,
  INTAKE_RESPONSE_STATUSES,
  INTAKE_SCHEMA_VERSION,
  IntakePlanCode,
  IntakeResponseStatus,
  PortalIntakeResponseRow,
  missingRequiredFields,
  toPublicResponse,
} from './portal.intake.types';

const SELECT_COLUMNS = `id, org_id, plan_code, schema_version, project_id, submitted_by, payload,
              status, review_note, reviewed_at, created_at, updated_at`;

export class PortalIntakeService {
  /** The form the client fills: code-owned schema, no per-org rows to maintain. */
  public static getForm(planCode: string) {
    const plan = String(planCode || '').toUpperCase() as IntakePlanCode;
    if (!INTAKE_PLAN_CODES.includes(plan)) {
      throw new Error(`[PORTAL-INTAKE] plan must be one of ${INTAKE_PLAN_CODES.join(', ')}`);
    }
    return { planCode: plan, schemaVersion: INTAKE_SCHEMA_VERSION, sections: DEFAULT_INTAKE_SCHEMA };
  }

  /** Client submits. Required-field validation happens here, never trusted from the UI. */
  public static async submitResponse(
    orgId: string,
    userId: string | null,
    input: { planCode: string; payload: Record<string, unknown>; projectId?: string | null }
  ) {
    if (!isUuid(orgId)) throw new Error('[PORTAL-INTAKE] Invalid orgId');
    if (!input.payload || typeof input.payload !== 'object' || Array.isArray(input.payload)) {
      throw new Error('[PORTAL-INTAKE] payload must be an object');
    }
    const form = PortalIntakeService.getForm(input.planCode);

    const missing = missingRequiredFields(form.sections, input.payload);
    if (missing.length > 0) {
      const err: any = new Error(`[PORTAL-INTAKE] Missing required fields: ${missing.join(', ')}`);
      err.missing = missing;
      throw err;
    }

    const projectId = input.projectId && isUuid(input.projectId) ? input.projectId : null;
    const res = await db.query<PortalIntakeResponseRow>(
      `INSERT INTO portal_intake_responses
         (org_id, plan_code, schema_version, project_id, submitted_by, payload, status)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'SUBMITTED')
       RETURNING ${SELECT_COLUMNS}`,
      [
        orgId,
        form.planCode,
        form.schemaVersion,
        projectId,
        userId && isUuid(userId) ? userId : null,
        JSON.stringify(input.payload),
      ]
    );
    return toPublicResponse(res.rows[0]);
  }

  public static async listResponses(orgId: string, status?: string) {
    if (!isUuid(orgId)) throw new Error('[PORTAL-INTAKE] Invalid orgId');
    const wanted = status ? String(status).toUpperCase() : null;
    if (wanted && !INTAKE_RESPONSE_STATUSES.includes(wanted as IntakeResponseStatus)) {
      throw new Error('[PORTAL-INTAKE] Invalid status filter');
    }
    const res = await db.query<PortalIntakeResponseRow>(
      `SELECT ${SELECT_COLUMNS}
       FROM portal_intake_responses
       WHERE org_id = $1 AND ($2::text IS NULL OR status = $2)
       ORDER BY created_at DESC LIMIT 100`,
      [orgId, wanted]
    );
    return res.rows.map(toPublicResponse);
  }

  public static async getResponse(orgId: string, responseId: string) {
    if (!isUuid(orgId) || !isUuid(responseId)) {
      throw new Error('[PORTAL-INTAKE] Invalid orgId or responseId');
    }
    const res = await db.query<PortalIntakeResponseRow>(
      `SELECT ${SELECT_COLUMNS} FROM portal_intake_responses
       WHERE org_id = $1 AND id = $2 LIMIT 1`,
      [orgId, responseId]
    );
    return res.rows.length === 0 ? null : toPublicResponse(res.rows[0]);
  }

  /** Director / Superadmin only: APPROVED or NEEDS_INFO, with a note. */
  public static async reviewResponse(
    orgId: string,
    responseId: string,
    reviewerId: string | null,
    input: { status: string; note?: string }
  ) {
    if (!isUuid(orgId) || !isUuid(responseId)) {
      throw new Error('[PORTAL-INTAKE] Invalid orgId or responseId');
    }
    const status = String(input.status || '').toUpperCase();
    if (status !== 'APPROVED' && status !== 'NEEDS_INFO') {
      throw new Error('[PORTAL-INTAKE] status must be APPROVED or NEEDS_INFO');
    }
    if (status === 'NEEDS_INFO' && !String(input.note || '').trim()) {
      throw new Error('[PORTAL-INTAKE] A note is required when asking for more information');
    }
    const res = await db.query<PortalIntakeResponseRow>(
      `UPDATE portal_intake_responses
       SET status = $3, review_note = $4, reviewed_by = $5, reviewed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE org_id = $1 AND id = $2
       RETURNING ${SELECT_COLUMNS}`,
      [orgId, responseId, status, input.note || null, reviewerId && isUuid(reviewerId) ? reviewerId : null]
    );
    return res.rows.length === 0 ? null : toPublicResponse(res.rows[0]);
  }
}
