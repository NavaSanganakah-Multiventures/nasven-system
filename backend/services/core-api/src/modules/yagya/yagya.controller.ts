/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — Controller
 */

import { Context } from 'hono';
import { YagyaService } from './yagya.service';
import { CreateSankalpInput, CreateDonationInput } from './yagya.types';
import { publicErrorMessage } from '../../core/http/error-response';

export class YagyaController {
  public static async listServices(c: Context) {
    try {
      const services = await YagyaService.listServices();
      return c.json({ success: true, data: services });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SERVICES_FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createSankalp(c: Context) {
    try {
      const body = (await c.req.json()) as CreateSankalpInput;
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SANKALP_REGISTRATION_FAILED', message: publicErrorMessage(err) } }, 500);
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
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'SANKALP_FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async createDonation(c: Context) {
    try {
      const body = (await c.req.json()) as CreateDonationInput;
      if (!body.donorName || !body.amount || !body.sevaType) {
        return c.json(
          {
            success: false,
            error: { code: 'VALIDATION_FAILED', message: 'दाता का नाम, राशि एवं सेवा प्रकार अनिवार्य हैं।' },
          },
          400
        );
      }

      const donation = await YagyaService.recordDonation(body);
      return c.json(
        {
          success: true,
          message: 'सहयोग संकल्प सफलतापूर्वक दर्ज हुआ। पावन आशीर्वाद।',
          data: donation,
        },
        201
      );
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'DONATION_RECORD_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }

  public static async listTestimonials(c: Context) {
    try {
      const testimonials = await YagyaService.listTestimonials();
      return c.json({ success: true, data: testimonials });
    } catch (err: any) {
      return c.json({ success: false, error: { code: 'TESTIMONIALS_FETCH_FAILED', message: publicErrorMessage(err) } }, 500);
    }
  }
}
