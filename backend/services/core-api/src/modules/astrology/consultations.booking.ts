/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Appointment target resolution — legacy Acharya service OR astrologer marketplace.
 *
 * Extracted from consultations.service.ts to keep that file under the
 * Rule 12 250-line limit. All queries filter by org_id (Rule 10).
 */

import { db } from '../../core/db/pool';
import type { ConsultationServiceRow, CreateAppointmentInput } from './consultations.types';
import { ConsultationServiceError } from './consultations.errors';
import { resolveAstrologerBooking } from './astrologers.booking.service';
import { AstrologerServiceError } from './astrologers.errors';

export interface AppointmentTarget {
  serviceId: string | null;
  serviceSlug: string | null;
  astrologerId: string | null;
  astrologerServiceId: string | null;
  feePaise: number;
  currency: string;
  productCode: string | null;
  serviceTitle: string;
}

export async function resolveAppointmentTarget(
  orgId: string,
  input: CreateAppointmentInput
): Promise<AppointmentTarget> {
  const isMarketplace = Boolean(input.astrologerId && input.astrologerServiceId);

  if (isMarketplace) {
    try {
      const resolved = await resolveAstrologerBooking(
        orgId,
        input.astrologerId as string,
        input.astrologerServiceId as string,
        input.consultationMode,
        input.preferredDate,
        input.preferredSlot
      );
      return {
        serviceId: null,
        serviceSlug: null,
        astrologerId: resolved.astrologer.id,
        astrologerServiceId: resolved.service.id,
        feePaise: Number(resolved.service.fee_paise || 0),
        currency: resolved.service.currency || 'INR',
        productCode: resolved.service.product_code,
        serviceTitle: resolved.service.title,
      };
    } catch (err) {
      if (err instanceof AstrologerServiceError) {
        throw new ConsultationServiceError(err.code, err.message, err.status as 400 | 403 | 404 | 409);
      }
      throw err;
    }
  }

  const slug = (input.serviceSlug || 'initial-callback').trim();
  const svcRes = await db.query<ConsultationServiceRow>(
    `SELECT id, slug, title, fee_paise, currency, product_code, supported_modes
       FROM astrology_consultation_services
      WHERE org_id = $1 AND slug = $2 AND is_active = TRUE
      LIMIT 1`,
    [orgId, slug]
  );
  const svc = svcRes.rows[0];
  if (!svc) {
    throw new ConsultationServiceError('INVALID_SERVICE', 'Selected consultation service was not found.', 400);
  }

  const modes = Array.isArray(svc.supported_modes) ? svc.supported_modes : ['call'];
  if (!modes.includes(input.consultationMode)) {
    throw new ConsultationServiceError(
      'UNSUPPORTED_MODE',
      `Mode ${input.consultationMode} is not available for ${svc.title}.`,
      400
    );
  }

  const conflict = await db.query<{ id: string }>(
    `SELECT id FROM astrology_appointments
      WHERE org_id = $1 AND preferred_date = $2 AND preferred_slot = $3
        AND astrologer_id IS NULL AND status IN ('PENDING', 'CONFIRMED')
      LIMIT 1`,
    [orgId, input.preferredDate, input.preferredSlot]
  );
  if (conflict.rows[0]) {
    throw new ConsultationServiceError(
      'SLOT_UNAVAILABLE',
      'यह समय-स्लॉट पहले से बुक (Confirmed) हो चुका है। कृपया कोई अन्य समय चुनें।',
      409
    );
  }

  return {
    serviceId: svc.id,
    serviceSlug: svc.slug,
    astrologerId: null,
    astrologerServiceId: null,
    feePaise: Number(svc.fee_paise || 0),
    currency: svc.currency || 'INR',
    productCode: svc.product_code,
    serviceTitle: svc.title,
  };
}
