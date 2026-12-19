/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork approvals controller — the user Allow/Deny gate for connector
 * WRITE actions. Flow: create (pending) -> decide (allowed|denied) ->
 * execute (only from allowed, exactly the approved Zoho write).
 */

import { Context } from 'hono';
import * as approvalsSvc from './cowork-approvals.service';
import { CoworkError } from './cowork.types';
import { recordUsage } from './cowork-usage.service';
import { body, fail, ok, param, requiredString, userId } from './cowork-http';

export class CoworkApprovalsController {
  public static async createApproval(c: Context) {
    try {
      const uid = userId(c);
      const b = await body(c);
      const provider = requiredString(b, 'provider', 40);
      const action = requiredString(b, 'action', 60);
      const row = await approvalsSvc.createApproval(uid, provider, action, b.payload);
      await recordUsage({
        userId: uid,
        eventType: 'connector_write_requested',
        metadata: { provider, action },
      }).catch(() => undefined);
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async listApprovals(c: Context) {
    try {
      const status = c.req.query('status');
      return ok(c, await approvalsSvc.listApprovals(userId(c), status));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async decideApproval(c: Context) {
    try {
      const uid = userId(c);
      const id = param(c, 'id');
      const b = await body(c);
      if (typeof b.allow !== 'boolean') {
        throw new CoworkError(400, 'INVALID_INPUT', 'allow (true/false) आवश्यक है');
      }
      const row = await approvalsSvc.decideApproval(uid, id, b.allow);
      await recordUsage({
        userId: uid,
        eventType: b.allow ? 'connector_write_allowed' : 'connector_write_denied',
        metadata: { action: row.action },
      }).catch(() => undefined);
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async executeApproval(c: Context) {
    try {
      const uid = userId(c);
      const row = await approvalsSvc.executeApproval(uid, param(c, 'id'));
      await recordUsage({
        userId: uid,
        eventType: 'connector_write_executed',
        metadata: { action: row.action },
      }).catch(() => undefined);
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }
}
