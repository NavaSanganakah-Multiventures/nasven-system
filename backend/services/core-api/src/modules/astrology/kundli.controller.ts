/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli Controller (save / list)
 */

import { Context } from 'hono';
import { saveKundli, listKundlis, deleteKundli, validateKundliInput } from './kundli.service';
import { AstrologyAuthContext } from './astrology-auth.middleware';
import { parseJsonBody } from './controller-utils';
import { handleProfileKundliError } from './profile-kundli.errors';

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
    } catch (err: unknown) {
      return handleProfileKundliError(c, err, 'KUNDLI_SAVE_FAILED', 'Unable to save kundli.');
    }
  }

  public static async list(c: Context) {
    try {
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const data = await listKundlis(authCtx.userId);
      return c.json({ success: true, data });
    } catch (err: unknown) {
      return handleProfileKundliError(c, err, 'KUNDLI_LIST_FAILED', 'Unable to list kundlis.');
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
    } catch (err: unknown) {
      return handleProfileKundliError(c, err, 'KUNDLI_DELETE_FAILED', 'Unable to delete kundli.');
    }
  }
}
