/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Deep Reports Controller
 * Coordinates Vedic planetary calculations with Python Heavy Worker for PDF generation.
 * Rule 12 compliant: Sub-250 lines modular controller.
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { env } from '../../core/config/env';
import { ok, fail, logCalculation, logHistory } from './controller-utils';
import { calculateAstro } from './astro.service';
import { calculateComprehensiveAnalysisService } from './yogas-doshas.service';
import { calculateDasha } from './dasha.service';

const RATNA_MAP: Record<number, { lifeStone: string; beneficStone: string }> = {
  1: { lifeStone: 'Moonga (Red Coral)', beneficStone: 'Pukhraj (Yellow Sapphire)' },
  2: { lifeStone: 'Heera (Diamond) / White Zircon', beneficStone: 'Panna (Emerald)' },
  3: { lifeStone: 'Panna (Emerald)', beneficStone: 'Neelam (Blue Sapphire)' },
  4: { lifeStone: 'Moti (Natural Pearl)', beneficStone: 'Moonga (Red Coral)' },
  5: { lifeStone: 'Manikya (Ruby)', beneficStone: 'Pukhraj (Yellow Sapphire)' },
  6: { lifeStone: 'Panna (Emerald)', beneficStone: 'Neelam (Blue Sapphire)' },
  7: { lifeStone: 'Heera (Diamond) / Opal', beneficStone: 'Neelam (Blue Sapphire)' },
  8: { lifeStone: 'Moonga (Red Coral)', beneficStone: 'Pukhraj (Yellow Sapphire)' },
  9: { lifeStone: 'Pukhraj (Yellow Sapphire)', beneficStone: 'Manikya (Ruby)' },
  10: { lifeStone: 'Neelam (Blue Sapphire)', beneficStone: 'Panna (Emerald)' },
  11: { lifeStone: 'Neelam (Blue Sapphire)', beneficStone: 'Heera (Diamond)' },
  12: { lifeStone: 'Pukhraj (Yellow Sapphire)', beneficStone: 'Moti (Pearl)' },
};

export class AstrologyReportsController {
  public static async generateDeepReport(c: Context) {
    try {
      const body = await c.req.json();
      if (!body.year || !body.month || !body.day) {
        return fail(c, 'INVALID_INPUT', 'Missing required date parameters (year, month, day).', 400);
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

      const ratna = RATNA_MAP[comprehensive.lagnaRashi] || RATNA_MAP[1];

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
        lifeStone: ratna.lifeStone,
        beneficStone: ratna.beneficStone,
      };

      logCalculation(c, '/api/v1/astrology/reports/deep', body);
      logHistory('/api/v1/astrology/reports/deep', body, reportData, c);

      // 4. If PDF export requested, dispatch asynchronously to Heavy Worker
      if (body.exportPdf === true) {
        const user = c.get('user');
        const orgId = c.get('orgId') || user?.orgId || '00000000-0000-0000-0000-000000000001';

        const insertRes = await db.query(
          `INSERT INTO system_jobs (org_id, job_type, payload, status)
           VALUES ($1, 'ASTROLOGY_DEEP_REPORT', $2, 'PENDING')
           RETURNING *`,
          [orgId, JSON.stringify(reportData)]
        );

        const job = insertRes.rows[0];
        const jobId = job.id;

        fetch(`${env.PYTHON_WORKER_URL}/internal/jobs/dispatch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Secret': env.INTERNAL_WORKER_SECRET,
          },
          body: JSON.stringify({
            jobId,
            orgId,
            jobType: 'ASTROLOGY_DEEP_REPORT',
            payload: reportData,
          }),
          signal: AbortSignal.timeout(5000),
        }).catch((dispatchErr) => {
          console.warn(`[ASTROLOGY_REPORT] Heavy worker dispatch notice for job ${jobId}: ${dispatchErr.message}`);
        });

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
    } catch (err: any) {
      return fail(c, 'DEEP_REPORT_CALCULATION_FAILED', err.message, 500);
    }
  }

  public static async getReportStatus(c: Context) {
    try {
      const jobId = c.req.param('job_id');
      if (!jobId) {
        return fail(c, 'MISSING_PARAM', 'Job ID is required', 400);
      }

      const res = await db.query(
        `SELECT id, org_id, job_type, status, result, output_file_id, error_message, created_at, updated_at
         FROM system_jobs
         WHERE id = $1 AND job_type IN ('ASTROLOGY_REPORT', 'ASTROLOGY_DEEP_REPORT')`,
        [jobId]
      );

      if (res.rows.length === 0) {
        return fail(c, 'NOT_FOUND', 'Astrology report job not found', 404);
      }

      const job = res.rows[0];
      const resultObj = typeof job.result === 'string' ? JSON.parse(job.result) : job.result || {};
      const downloadUrl = resultObj.download_url || (job.output_file_id ? `/api/v1/storage/public/${job.output_file_id}` : null);

      return ok(c, {
        jobId: job.id,
        status: job.status,
        downloadUrl,
        result: resultObj,
        errorMessage: job.error_message,
        createdAt: job.created_at,
        updatedAt: job.updated_at,
      });
    } catch (err: any) {
      return fail(c, 'STATUS_CHECK_FAILED', err.message, 500);
    }
  }
}
