/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Customizable LMS & ERP Engine (Gurukul to University)
 * Dynamic JSONB Terminology Config & Academic Course/Shakha Management.
 */

import { Context } from 'hono';

const lmsCoursesStore = new Map<string, any[]>();
const orgTerminologyStore = new Map<string, any>();

export class LmsController {
  public static async listCourses(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const courses = lmsCoursesStore.get(orgId) || [];
    const terminology = orgTerminologyStore.get(orgId) || {
      course: 'Course',
      instructor: 'Instructor',
      student: 'Student',
      batch: 'Batch',
    };

    return c.json({
      success: true,
      data: { courses, terminology },
    });
  }

  public static async createCourse(c: Context) {
    try {
      const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
      const body = await c.req.json();

      if (!body.title) {
        return c.json(
          { success: false, error: { code: 'VALIDATION_FAILED', message: 'title is required' } },
          400
        );
      }

      const newCourse = {
        id: `crs_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        orgId,
        title: body.title,
        code: body.code || 'NAS-101',
        description: body.description || '',
        customFields: body.customFields || {},
        isPublished: body.isPublished ?? true,
        createdAt: new Date().toISOString(),
      };

      const existing = lmsCoursesStore.get(orgId) || [];
      existing.unshift(newCourse);
      lmsCoursesStore.set(orgId, existing);

      return c.json({ success: true, data: newCourse }, 201);
    } catch (err: any) {
      return c.json(
        { success: false, error: { code: 'CREATE_FAILED', message: err.message } },
        400
      );
    }
  }

  public static async updateTerminology(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId || 'default_org';
    const body = await c.req.json();

    // Example Gurukul mapping: { course: "Shakha / Vishaya", instructor: "Acharya / Guru", student: "Shishya / Vidyarthi" }
    orgTerminologyStore.set(orgId, body);

    return c.json({
      success: true,
      message: 'Terminology configuration updated successfully',
      data: body,
    });
  }
}
