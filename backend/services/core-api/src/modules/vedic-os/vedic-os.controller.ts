/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Navasanganakah Vedic Enterprise Operating System (V-OS) Controller
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { clampLimit } from '../../core/http/pagination';
import { KalMuhurtaService } from './kal-muhurta.service';
import { TrigunaService } from './triguna.service';
import { VastuService } from './vastu.service';
import { PaninianParser } from './paninian-parser';
import type { TrigunaTelemetryInput } from './vedic-os.types';

export class VedicOsController {
  // 1. Kaal-Jnana & Muhurta Endpoints
  public static async getCurrentMuhurta(c: Context) {
    const muhurta = KalMuhurtaService.getCurrentMuhurta();
    return c.json({ success: true, data: { muhurta } });
  }

  public static async logActionMuhurta(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json<Record<string, any>>();

    if (!body.actionType) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'actionType is required' } }, 400);
    }

    const log = await KalMuhurtaService.logEnterpriseMuhurta(orgId, body.actionType, body.referenceId);
    return c.json({ success: true, data: { log } }, 201);
  }

  public static async listMuhurtaLogs(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    // Bounded pagination: unclamped, `?limit=-1` reached PostgreSQL as a
    // negative LIMIT and failed the request with a 500.
    const limit = clampLimit(c.req.query('limit'));
    const logs = await KalMuhurtaService.listMuhurtaLogs(orgId, limit);
    return c.json({ success: true, data: { total: logs.length, logs } });
  }

  // 2. Samkhya Tri-Guna Endpoints
  public static async getTrigunaProfile(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.req.param('userId') || c.get('user')?.userId;
    const profile = await TrigunaService.getProfile(orgId, userId);
    return c.json({ success: true, data: { profile } });
  }

  public static async recordTrigunaTelemetry(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json<Record<string, any>>();

    if (!body.userId || body.responseLatencyMs === undefined) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'userId and responseLatencyMs required' } }, 400);
    }

    const profile = await TrigunaService.recordTelemetry(orgId, {
      userId: body.userId,
      responseLatencyMs: Number(body.responseLatencyMs),
      isAccurate: body.isAccurate ?? true,
      completedOnTime: body.completedOnTime ?? true,
      taskType: body.taskType || 'STRATEGIC_AUDIT',
    });

    return c.json({ success: true, data: { profile } });
  }

  public static async recommendTaskAllocation(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const rawTaskType = (c.req.query('taskType') || 'STRATEGIC_AUDIT').toUpperCase();
    const taskType: TrigunaTelemetryInput['taskType'] =
      rawTaskType === 'URGENT_SALES' || rawTaskType === 'ROUTINE_OPS'
        ? rawTaskType
        : 'STRATEGIC_AUDIT';
    const recommendations = await TrigunaService.recommendTaskAllocation(orgId, taskType);
    return c.json({ success: true, data: { taskType, recommendations } });
  }

  // 3. Vastu Spatial Endpoints
  public static async listVastuZones(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const zones = await VastuService.listZones(orgId);
    return c.json({ success: true, data: { total: zones.length, zones } });
  }

  public static async createVastuZone(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const body = await c.req.json<Record<string, any>>();

    if (!body.name || !body.direction || !body.primaryActivity) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'name, direction, primaryActivity required' } }, 400);
    }

    const zone = await VastuService.createZone(orgId, body as Parameters<typeof VastuService.createZone>[1]);
    return c.json({ success: true, data: { zone } }, 201);
  }

  public static async getVastuCrossAnalytics(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const analytics = await VastuService.getCrossModuleAnalytics(orgId);
    return c.json({ success: true, data: analytics });
  }

  // 4. Paninian Deterministic Validation
  public static async paninianValidate(c: Context) {
    const body = await c.req.json<Record<string, any>>();
    const type = (body.type || '').toUpperCase();
    const identifier = (body.identifier || '').trim();

    if (!identifier || !type) {
      return c.json({ success: false, error: { code: 'INVALID_INPUT', message: 'type and identifier required' } }, 400);
    }

    let result;
    if (type === 'PAN') {
      result = PaninianParser.parsePAN(identifier);
    } else if (type === 'GSTIN') {
      result = PaninianParser.parseGSTIN(identifier);
    } else if (type === 'CIN') {
      result = PaninianParser.parseCIN(identifier);
    } else {
      return c.json({ success: false, error: { code: 'UNSUPPORTED_TYPE', message: 'Supported: PAN, GSTIN, CIN' } }, 400);
    }

    return c.json({ success: true, data: result }, result.isValid ? 200 : 422);
  }
}

