/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Navasanganakah Vedic Enterprise Operating System (V-OS) Routes
 * Rule 12 compliant: Sub-250 lines modular routes file.
 */

import { Hono } from 'hono';
import { VedicOsController } from './vedic-os.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const vedicOsRouter = new Hono();

// Global Auth Guard for V-OS
vedicOsRouter.use('*', authMiddleware);

// 1. Kaal-Jnana & Muhurta Engine
vedicOsRouter.get('/muhurta/current', VedicOsController.getCurrentMuhurta);
vedicOsRouter.post(
  '/muhurta/log',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']),
  VedicOsController.logActionMuhurta
);
vedicOsRouter.get(
  '/muhurta/logs',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']),
  VedicOsController.listMuhurtaLogs
);

// 2. Samkhya Tri-Guna Psychometrics Engine
vedicOsRouter.get(
  '/triguna/profile/:userId?',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  VedicOsController.getTrigunaProfile
);
vedicOsRouter.post(
  '/triguna/telemetry',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']),
  VedicOsController.recordTrigunaTelemetry
);
vedicOsRouter.get(
  '/triguna/recommend-allocation',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']),
  VedicOsController.recommendTaskAllocation
);

// 3. Vastu Shastra Spatial Relational Intelligence
vedicOsRouter.get(
  '/vastu/zones',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  VedicOsController.listVastuZones
);
vedicOsRouter.post(
  '/vastu/zones',
  rbacMiddleware(['OWNER', 'ADMIN']),
  VedicOsController.createVastuZone
);
vedicOsRouter.get(
  '/vastu/cross-analytics',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER']),
  VedicOsController.getVastuCrossAnalytics
);

// 4. Paninian Deterministic CFG Parser
vedicOsRouter.post(
  '/parser/validate',
  rbacMiddleware(['OWNER', 'ADMIN', 'MANAGER', 'STAFF']),
  VedicOsController.paninianValidate
);

