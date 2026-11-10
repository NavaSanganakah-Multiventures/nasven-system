/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Auth Controller (register / login / me)
 */

import { Context } from 'hono';
import { registerUser, loginUser, getMe } from './auth.service';
import { AstrologyAuthContext } from './astrology-auth.middleware';
import { attachSsoCookie } from '../../core/security/sso-cookie';
import { publicErrorMessage } from '../../core/http/error-response';

export class AstrologyAuthController {
  public static async register(c: Context) {
    try {
      const body = await c.req.json();
      const { name, email, password } = body;
      if (!name || !email || !password) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Name, email, and password are required.' } },
          400
        );
      }
      const result = await registerUser(name, email, password);
      return c.json({ success: true, data: result }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'REGISTRATION_FAILED', message: publicErrorMessage(err) } },
        400
      );
    }
  }

  public static async login(c: Context) {
    try {
      const body = await c.req.json();
      const { email, password } = body;
      if (!email || !password) {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'Email and password are required.' } },
          400
        );
      }
      const result = await loginUser(email, password);
      if (result.token) {
        attachSsoCookie(c, result.token);
      }
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'AUTH_FAILED', message: publicErrorMessage(err) } },
        401
      );
    }
  }

  public static async me(c: Context) {
    try {
      const authCtx = c.get('astrologyAuth') as AstrologyAuthContext;
      const result = await getMe(authCtx.userId);
      return c.json({ success: true, data: result });
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'PROFILE_FAILED', message: publicErrorMessage(err) } },
        err.message === 'User not found' ? 404 : 500
      );
    }
  }
}
