/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * LMS / Gurukul ERP Router
 */

import { Hono } from 'hono';
import { LmsController } from './lms.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { requirePermission } from '../../middlewares/rbac.middleware';

export const lmsRouter = new Hono();

lmsRouter.use('*', authMiddleware);

lmsRouter.get('/courses', requirePermission('lms:read'), LmsController.listCourses);
lmsRouter.post('/courses', requirePermission('lms:write'), LmsController.createCourse);
lmsRouter.post(
  '/terminology',
  requirePermission('lms:admin'),
  LmsController.updateTerminology
);
