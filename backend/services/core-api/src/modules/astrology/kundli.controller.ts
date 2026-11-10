/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli Controller (save / list)
 */

import { Context } from 'hono';
import { saveKundli, listKundlis, validateKundliInput } from './kundli.service';
import { AstrologyAuthContext } from './astrology-auth.middleware';
import { publicErrorMessage } from '../../core/http/error-response';

export class AstrologyKundliController {
  public static async save(c: Context) {
    try {
      const body = await c.req.json();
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
        { success: false, error: { code: 'KUNDLI_SAVE_FAILED', message: publicErrorMessage(err) } },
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
        { success: false, error: { code: 'KUNDLI_LIST_FAILED', message: publicErrorMessage(err) } },
        500
      );
    }
  }
}