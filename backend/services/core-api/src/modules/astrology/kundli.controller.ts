/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli Controller (save / list)
 */

import { Context } from 'hono';
import { saveKundli, listKundlis, deleteKundli, validateKundliInput } from './kundli.service';
import { AstrologyAuthContext } from './astrology-auth.middleware';
import { parseJsonBody } from './controller-utils';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AstrologyKundliController {
  public static async save(c: Context) {
    try {
      const body = await parseJsonBody(c);
      if (!validateKundliInput(body)) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Missing required fields' } },
          400
        );
      }
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const result = await saveKundli(authCtx.userId, body);
      return c.json(
        {
          success: true,
          message: 'कुंडली सफलतापूर्वक सहेजी गई (Kundli saved successfully)',
          data: result,
        },
        201
      );
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'KUNDLI_SAVE_FAILED', message: err.message } },
        500
      );
    }
  }

  public static async list(c: Context) {
    try {
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const data = await listKundlis(authCtx.userId);
      return c.json({ success: true, data });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'KUNDLI_LIST_FAILED', message: err.message } },
        500
      );
    }
  }

  public static async remove(c: Context) {
    try {
      const id = (c.req.param('id') || '').trim();
      if (!UUID_RE.test(id)) {
        return c.json(
          { success: false, error: { code: 'INVALID_ID', message: 'Valid kundli UUID is required.' } },
          400
        );
      }
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const deleted = await deleteKundli(authCtx.userId, id);
      if (!deleted) {
        return c.json(
          { success: false, error: { code: 'NOT_FOUND', message: 'Saved kundli not found.' } },
          404
        );
      }
      return c.json({
        success: true,
        message: 'कुंडली हटाई गई (Kundli deleted successfully)',
        data: { id },
      });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'KUNDLI_DELETE_FAILED', message: err.message } },
        500
      );
    }
  }
}