/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology Module — Deep Reports Controller
 * Coordinates Vedic planetary calculations with Python Heavy Worker for PDF generation.
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { dispatchJobToWorker } from '../jobs/jobs.dispatcher';
import { ok, fail, logCalculation, logHistory, hasFiniteOptionalNumericFields } from './controller-utils';
import { calculateAstro } from './astro.service';
import { calculateComprehensiveAnalysisService } from './yogas-doshas.service';
import { calculateDasha } from './dasha.service';
import { verifySuperAdminDb } from '../../core/security/superadmin';
import { requireDeepReportAccess } from '../payments/entitlement.service';
import { publicReportJobErrorMessage, reportInternalError } from './report-response.error';

export class AstrologyReportsController {
  public static async generateDeepReport(c: Context) {
    try {
      const body = await c.req.json<Record<string, any>>().catch(() => null);
      if (!body || !body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
      }
      // Non-numeric date/time/coordinate values previously produced NaN
      // dates deep in the engines (500); numeric strings still pass and are
      // converted with Number() below exactly as before.
      if (
        !hasFiniteOptionalNumericFields(body, [
          'year', 'month', 'day', 'hour', 'minute', 'timezoneOffset', 'latitude', 'longitude',
        ])
      ) {
        return fail(c, 'INVALID_INPUT', 'Invalid numeric parameters: numeric fields must be numbers.', 400);
      }

      const input = {
        year: Number(body.year),
        month: Number(body.month),
        day: Number(body.day),
        hour: body.hour !== undefined ? Number(body.hour) : 12,
        minute: body.minute !== undefined ? Number(body.minute) : 0,
        timezoneOffset: body.timezoneOffset !== undefined ? Number(body.timezoneOffset) : 5.5,
        latitude: body.latitude !== undefined ? Number(body.latitude) : 23.2599,
        longitude: body.longitude !== undefined ? Number(body.longitude) : 77.4126,
        ayanamsa: body.ayanamsa || 'LAHIRI',
        observerType: body.observerType || body.calculationMode || 'geocentric',
        calculationMode: body.calculationMode || body.observerType || 'geocentric',
      };

      const nativeName = body.nativeName || 'Seeker';
      const place = body.place || 'India';

      // 1. Compute astronomical positions
      const astro = calculateAstro(input);

      // 2. Compute classical yogas & doshas
      const comprehensive = calculateComprehensiveAnalysisService(input);

      // 3. Compute Vimshottari Mahadasha
      const dasha = calculateDasha(
        {
          ...input,
          targetDate: body.targetDate,
          currentMahadashaOnly: true,
        },
        'vimshottari'
      );

      const reportData = {
        nativeName,
        dob: `${input.year}-${String(input.month).padStart(2, '0')}-${String(input.day).padStart(2, '0')}`,
        tob: `${String(input.hour).padStart(2, '0')}:${String(input.minute).padStart(2, '0')}`,
        place,
        latitude: input.latitude,
        longitude: input.longitude,
        lagnaRashi: comprehensive.lagnaRashi,
        ayanamsa: astro.ayanamsa,
        calculationMode: astro.calculationMode,
        planets: astro.planets,
        yogas: comprehensive.yogas.yogas,
        totalYogas: comprehensive.yogas.totalYogasFound,
        doshas: comprehensive.doshas,
        dashaTree: dasha,
      };

      logCalculation(c, '/api/v1/astrology/reports/deep', body);
      logHistory('/api/v1/astrology/reports/deep', body, reportData, c);

      // 4. If PDF export requested, dispatch asynchronously to Heavy Worker
      if (body.exportPdf === true) {
        const user = c.get('user');
        const astroAuth = c.get('astrologyAuth') as { userId?: string } | undefined;
        const rawUserId = astroAuth?.userId || user?.userId || null;
        const ownerUserId =
          rawUserId && rawUserId !== '00000000-0000-0000-0000-000000000000' ? rawUserId : null;
        // Entitlement gate for the paid PDF job (fail-closed: needs an ACTIVE
        // `astro_deep_report` product and a paid order).
        if (!ownerUserId) {
          return fail(c, 'UNAUTHORIZED', 'Sign in required for PDF export', 401);
        }
        // Superadmin bypass needs DB verification, not just the JWT claim.
        const isDbSuperAdmin =
          user?.isSuperAdmin === true && (await verifySuperAdminDb(user.userId));
        const access = await requireDeepReportAccess(ownerUserId, isDbSuperAdmin);
        if (!access.allowed) {
          if (access.code === 'NOT_CONFIGURED') {
            return fail(c, 'PDF_EXPORT_UNAVAILABLE', access.reason ?? 'PDF export unavailable', 503);
          }
          return fail(c, 'PAYMENT_REQUIRED', access.reason ?? 'Payment required', 402);
        }
        const orgId = c.get('orgId') || user?.orgId || '00000000-0000-0000-0000-000000000001';
        const jobPayload = {
          ...reportData,
          ownerUserId,
          isPublicReport: !ownerUserId,
        };

        const insertRes = await db.query(
          `INSERT INTO system_jobs (org_id, job_type, payload, status)
           VALUES ($1, 'ASTROLOGY_DEEP_REPORT', $2, 'PENDING')
           RETURNING *`,
          [orgId, JSON.stringify(jobPayload)]
        );

        const job = insertRes.rows[0];
        const jobId = job.id;

        const dispatched = await dispatchJobToWorker({
          jobId,
          orgId,
          jobType: 'ASTROLOGY_DEEP_REPORT',
          // jobPayload carries isPublicReport + ownerUserId so the worker
          // writes authenticated reports to the PRIVATE vault zone
          // (audit 2026-12-13; previously every report was public).
          payload: jobPayload,
        });

        if (!dispatched) {
          return c.json(
            {
              success: false,
              error: {
                code: 'WORKER_UNAVAILABLE',
                message:
                  'Background worker is not reachable; the PDF job was marked FAILED. Please retry.',
              },
              data: { jobId, status: 'FAILED' },
            },
            503
          );
        }

        return c.json(
          {
            success: true,
            message: 'Astrology deep report generated; PDF export dispatched to background worker.',
            data: {
              jobId,
              status: 'PENDING',
              statusEndpoint: `/api/v1/astrology/reports/${jobId}`,
              report: reportData,
            },
          },
          202
        );
      }

      return ok(c, reportData);
    } catch (err: unknown) {
      return reportInternalError(c, err, 'DEEP_REPORT_CALCULATION_FAILED', 'Unable to generate deep report.');
    }
  }

  public static async getReportStatus(c: Context) {
    try {
      const jobId = (c.req.param('job_id') || '').trim();
      if (!jobId) {
        return fail(c, 'MISSING_PARAM', 'Job ID is required', 400);
      }
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(jobId)) {
        return fail(c, 'INVALID_PARAM', 'Invalid job ID format', 400);
      }

      const res = await db.query(
        `SELECT id, org_id, job_type, payload, status, result, output_file_id, error_message, created_at, updated_at
         FROM system_jobs
         WHERE id = $1 AND job_type IN ('ASTROLOGY_REPORT', 'ASTROLOGY_DEEP_REPORT')`,
        [jobId]
      );

      if (res.rows.length === 0) {
        return fail(c, 'NOT_FOUND', 'Astrology report job not found', 404);
      }

      const job = res.rows[0];
      const user = c.get('user');
      const astroAuth = c.get('astrologyAuth') as { userId?: string } | undefined;
      const rawCallerId = astroAuth?.userId || user?.userId || null;
      const callerUserId =
        rawCallerId && rawCallerId !== '00000000-0000-0000-0000-000000000000' ? rawCallerId : null;
      const jobPayload = typeof job.payload === 'string' ? JSON.parse(job.payload) : job.payload || {};
      const rawOwnerId = jobPayload?.ownerUserId || null;
      const ownerUserId =
        rawOwnerId && rawOwnerId !== '00000000-0000-0000-0000-000000000000' ? rawOwnerId : null;

      if (!user?.isSuperAdmin) {
        // Public (guest-owned) jobs return the full result payload here —
        // profile data and the download URL — so they must never be readable
        // by a logged-in stranger. A job belongs to its owner, or to nobody.
        if (!callerUserId || !ownerUserId || ownerUserId !== callerUserId) {
          return fail(c, 'FORBIDDEN', 'Access denied to another user report job.', 403);
        }
      }
      const resultObj = typeof job.result === 'string' ? JSON.parse(job.result) : job.result || {};
      const downloadUrl =
        resultObj.download_url ||
        (job.output_file_id
          ? resultObj.is_public === false
            ? `/api/v1/storage/files/${job.output_file_id}`
            : `/api/v1/storage/public/${job.output_file_id}`
          : null);

      return ok(c, {
        jobId: job.id,
        status: job.status,
        downloadUrl,
        result: resultObj,
        errorMessage: publicReportJobErrorMessage(job.status),
        createdAt: job.created_at,
        updatedAt: job.updated_at,
      });
    } catch (err: unknown) {
      return reportInternalError(c, err, 'STATUS_CHECK_FAILED', 'Unable to check report status.');
    }
  }
}
