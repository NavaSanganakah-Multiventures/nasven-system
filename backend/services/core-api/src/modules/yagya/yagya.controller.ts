/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — Controller
 */

import { Context } from 'hono';
import { logger } from '../../core/observability/logger';
import { YagyaService } from './yagya.service';
import { CreateSankalpInput } from './yagya.types';

export class YagyaController {
  public static async listServices(c: Context) {
    try {
      const services = await YagyaService.listServices();
      return c.json({ success: true, data: services });
    } catch {
      logger.error('yagya.services_fetch_failed');
      return c.json({ success: false, error: { code: 'SERVICES_FETCH_FAILED', message: 'सेवाएँ अभी उपलब्ध नहीं हैं।' } }, 500);
    }
  }

  public static async createSankalp(c: Context) {
    let body: CreateSankalpInput;
    try {
      body = (await c.req.json<Record<string, any>>()) as CreateSankalpInput;
    } catch {
      return c.json({ success: false, error: { code: 'INVALID_JSON', message: 'अनुरोध JSON प्रारूप में होना चाहिए।' } }, 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return c.json({ success: false, error: { code: 'VALIDATION_FAILED', message: 'संकल्प विवरण आवश्यक है।' } }, 400);
    }
    try {
      if (!body.fullName || !body.parentName || !body.gotra || !body.yagyaId || !body.sankalpDate || !body.phone) {
        return c.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: 'अनिवार्य विवरण अपूर्ण हैं: यजमान नाम, पिता/पति नाम, गोत्र, यज्ञ प्रकार, तिथि व फोन अनिवार्य हैं।',
            },
          },
          400
        );
      }

      const sankalp = await YagyaService.createSankalp(body);
      return c.json(
        {
          success: true,
          message: 'पावन यज्ञ संकल्प सफलतापूर्वक पंजीकृत हुआ।',
          data: sankalp,
        },
        201
      );
    } catch {
      logger.error('yagya.sankalp_registration_failed');
      return c.json({ success: false, error: { code: 'SANKALP_REGISTRATION_FAILED', message: 'संकल्प अभी पंजीकृत नहीं हो पाया।' } }, 500);
    }
  }

  public static async getSankalp(c: Context) {
    try {
      const token = c.req.param('token');
      if (!token) {
        return c.json({ success: false, error: { code: 'INVALID_TOKEN', message: 'टोकन संख्या आवश्यक है।' } }, 400);
      }

      const sankalp = await YagyaService.getSankalpByToken(token);
      if (!sankalp) {
        return c.json({ success: false, error: { code: 'SANKALP_NOT_FOUND', message: 'संकल्प विवरण नहीं मिला।' } }, 404);
      }

      return c.json({ success: true, data: sankalp });
    } catch {
      logger.error('yagya.sankalp_fetch_failed');
      return c.json({ success: false, error: { code: 'SANKALP_FETCH_FAILED', message: 'संकल्प विवरण अभी उपलब्ध नहीं है।' } }, 500);
    }
  }

  public static async createDonation(c: Context) {
    return c.json(
      {
        success: false,
        error: {
          code: 'DONATIONS_DISABLED_UNDER_OPC',
          message:
            'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED operates as a commercial software and educational portal (NIC 62011); donation pledges are disabled.',
        },
      },
      410
    );
  }

  public static async listTestimonials(c: Context) {
    try {
      const testimonials = await YagyaService.listTestimonials();
      return c.json({ success: true, data: testimonials });
    } catch {
      logger.error('yagya.testimonials_fetch_failed');
      return c.json({ success: false, error: { code: 'TESTIMONIALS_FETCH_FAILED', message: 'अनुभव अभी उपलब्ध नहीं हैं।' } }, 500);
    }
  }
}
